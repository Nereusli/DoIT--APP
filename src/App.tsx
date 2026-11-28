import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera'

import {
  Task,
  Completion,
  TaskDraft,
  Project,
  ProjectDraft,
  Profile,
  Note,
  NoteDraft,
  ViewKey,
} from './types'
import { todayStr, fullLabel } from './lib/date'
import { pickToday, ScheduledItem, draftFromTask, occursOn } from './lib/recurrence'
import {
  loadTasks,
  loadCompletions,
  loadProjects,
  loadProfile,
  loadNotes,
  createTask,
  updateTask,
  deleteTask,
  completeTask,
  uncompleteTask,
  createProject,
  updateProject,
  deleteProject,
  createNote,
  updateNote,
  deleteNote,
  archiveProject,
  saveProfile,
  getSession,
  signOut,
} from './lib/api'
import { rescheduleReminders, sendTestNotification, notificationDiagnostics } from './lib/notify'
import { DoitBridge, syncTaskToClock } from './lib/native'
import { fileToAvatarDataUrl, dataUrlToAvatarDataUrl } from './lib/avatar'

import AuthScreen from './components/AuthScreen'
import TabBar from './components/TabBar'
import TodayView from './components/TodayView'
import PlanView from './components/PlanView'
import ProjectView from './components/ProjectView'
import LongTermView from './components/LongTermView'
import HistoryView from './components/HistoryView'
import TaskEditor from './components/TaskEditor'
import ProjectEditor from './components/ProjectEditor'
import BatchBar from './components/BatchBar'
import NotesView from './components/NotesView'
import NoteEditor from './components/NoteEditor'
import QuickAdd from './components/QuickAdd'
import { THEMES, isThemeKey, DEFAULT_THEME } from './lib/themes'

interface EditorState {
  mode: 'create' | 'edit'
  task?: Task
  draft: TaskDraft
}

interface ProjectEditorState {
  mode: 'create' | 'edit'
  project?: Project
  draft: ProjectDraft
}

function blankDraft(schedule: TaskDraft['schedule'] = 'once', projectId: number | null = null): TaskDraft {
  const today = todayStr()
  return {
    title: '',
    note: '',
    schedule,
    weekdays: schedule === 'weekly' ? [new Date().getDay()] : [],
    interval_days: 2,
    anchor_date: today,
    due_date: today,
    start_time: '',
    due_time: '',
    priority: 'normal',
    alarm_sync: false,
    project_id: projectId,
  }
}

/** 勾选完成时的小振动（APK 里走系统振动器，网页版静默） */
function haptic(pattern: number | number[] = 12) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* 不支持就算了 */
  }
}

function blankProject(): ProjectDraft {
  const today = todayStr()
  return { title: '', note: '', color: 'indigo', start_date: today, end_date: today }
}

export default function App() {
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)
  const [tasks, setTasks] = useState<Task[]>([])
  const [completions, setCompletions] = useState<Completion[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [profile, setProfile] = useState<Profile | null>(null)
  const [email, setEmail] = useState('')
  const [view, setView] = useState<ViewKey>('today')
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [projectEditor, setProjectEditor] = useState<ProjectEditorState | null>(null)
  const [openProjectId, setOpenProjectId] = useState<number | null>(null)
  const [toast, setToast] = useState('')
  const [showMe, setShowMe] = useState(false)
  const fileRef = useRef<HTMLInputElement | null>(null)
  /** 计划视图当前选中的日期（App 持有，点 + 新建任务时默认用这一天） */
  const [planDate, setPlanDate] = useState(todayStr())
  /** 批量管理模式 */
  const [batchMode, setBatchMode] = useState(false)
  const [batchIds, setBatchIds] = useState<number[]>([])
  const [batchBusy, setBatchBusy] = useState(false)
  /** 主题色 */
  const [theme, setTheme] = useState<string>(localStorage.getItem('doit-theme') ?? DEFAULT_THEME)
  /** 用户名输入框 */
  const [nameInput, setNameInput] = useState('')
  /** 随手记 */
  const [notes, setNotes] = useState<Note[]>([])
  const [noteEditor, setNoteEditor] = useState<{ mode: 'create' | 'edit'; note?: Note; draft: NoteDraft } | null>(null)
  /** 加号展开的三选一 */
  const [fabOpen, setFabOpen] = useState(false)
  const reminderWarned = useRef(false)

  const today = todayStr()

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(''), 2200)
  }, [])

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const [t, c, p, pf, ns] = await Promise.all([
        loadTasks(),
        loadCompletions(),
        loadProjects(),
        loadProfile(),
        loadNotes(),
      ])
      setTasks(t)
      setCompletions(c)
      setProjects(p)
      setProfile(pf)
      setNotes(ns)
    } catch (e) {
      showToast(`加载失败：${(e as Error)?.message ?? '网络异常'}`)
    } finally {
      setLoading(false)
    }
  }, [showToast])

  const init = useCallback(async () => {
    try {
      const session = await getSession()
      if (!session) {
        setAuthed(false)
        setLoading(false)
        return
      }
      setEmail(session.user?.email ?? '')
      setAuthed(true)
      await reload()
    } catch {
      setAuthed(false)
      setLoading(false)
    }
  }, [reload])

  useEffect(() => {
    void init()
  }, [init])

  // 回到 App 时刷新一次，保证多设备之间数据是新的
  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !authed) return
    const sub = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) void reload()
    })
    return () => {
      void sub.then((h) => h.remove())
    }
  }, [authed, reload])

  // 任务变化后重排今日提醒（未来 7 天滚动）
  useEffect(() => {
    if (!authed) return
    const withTime = tasks.filter((t) => !t.archived && t.due_time)
    void rescheduleReminders(withTime).then((r) => {
      if (!r.ok && r.reason && !reminderWarned.current) {
        reminderWarned.current = true
        showToast(`提醒未能开启：${r.reason}`)
      }
    })
  }, [authed, tasks, showToast])

  // 主题色：切换 data-theme，本地缓存 + 云端 profiles 同步
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('doit-theme', theme)
  }, [theme])

  // 登录后用云端保存的主题
  useEffect(() => {
    if (profile && isThemeKey(profile.theme)) setTheme(profile.theme)
  }, [profile])

  const todayItems = useMemo(() => pickToday(tasks, completions, today), [tasks, completions, today])

  const doneToday = todayItems.filter((i) => i.done).length
  const totalToday = todayItems.length
  const pct = totalToday === 0 ? 0 : Math.round((doneToday / totalToday) * 100)

  const longTasks = tasks.filter((t) => t.schedule === 'someday' && !t.archived)
  const toggleToday = async (item: ScheduledItem) => {
    try {
      if (item.done && item.completion) {
        await uncompleteTask(item.completion.id)
        setCompletions((cs) => cs.filter((c) => c.id !== item.completion!.id))
      } else {
        const created = await completeTask(item.task, today)
        setCompletions((cs) => [created, ...cs])
        haptic(14)
      }
    } catch (e) {
      showToast(`操作失败：${(e as Error)?.message ?? '网络异常'}`)
    }
  }

  const toggleForDate = async (task: Task, date: string, completion?: Completion) => {
    try {
      if (completion) {
        await uncompleteTask(completion.id)
        setCompletions((cs) => cs.filter((c) => c.id !== completion.id))
      } else {
        const created = await completeTask(task, date)
        setCompletions((cs) => [created, ...cs])
        haptic(14)
      }
    } catch (e) {
      showToast(`操作失败：${(e as Error)?.message ?? '网络异常'}`)
    }
  }

  const handleSaveTask = async (draft: TaskDraft) => {
    if (!editor) return
    if (editor.mode === 'create') {
      const sortOrder = tasks.reduce((m, t) => Math.max(m, t.sort_order), 0) + 1
      const created = await createTask(draft, sortOrder)
      setTasks((ts) => [...ts, created])
      showToast('已添加')
    } else if (editor.task) {
      const updated = await updateTask(editor.task.id, draft)
      if (updated) {
        setTasks((ts) => ts.map((t) => (t.id === updated.id ? updated : t)))
        showToast('已保存')
      }
    }
    // 闹钟联动：勾选了「写入系统闹钟」且有提醒时间就同步一条真实闹钟
    if (draft.alarm_sync && draft.due_time && draft.schedule !== 'someday') {
      const r = await syncTaskToClock({
        title: draft.title.trim(),
        schedule: draft.schedule,
        weekdays: draft.weekdays,
        due_time: draft.due_time,
        due_date: draft.due_date || null,
      })
      if (r.ok) {
        showToast('已写入系统闹钟 ⏰')
      } else {
        showToast(`闹钟未写入：${r.reason}`)
      }
    }
    setEditor(null)
  }

  const handleDeleteTask = async () => {
    if (!editor?.task) return
    const id = editor.task.id
    await deleteTask(id)
    setTasks((ts) => ts.filter((t) => t.id !== id))
    setCompletions((cs) => cs.filter((c) => c.task_id !== id))
    setEditor(null)
    showToast('已删除')
  }

  const handleSaveProject = async (draft: ProjectDraft) => {
    if (!projectEditor) return
    if (projectEditor.mode === 'create') {
      const created = await createProject(draft)
      setProjects((ps) => [...ps, created])
      showToast('项目已创建')
    } else if (projectEditor.project) {
      const updated = await updateProject(projectEditor.project.id, draft)
      if (updated) {
        setProjects((ps) => ps.map((p) => (p.id === updated.id ? updated : p)))
        showToast('已保存')
      }
    }
    setProjectEditor(null)
  }

  const handleDeleteProject = async () => {
    if (!projectEditor?.project) return
    const id = projectEditor.project.id
    await deleteProject(id)
    setProjects((ps) => ps.filter((p) => p.id !== id))
    setTasks((ts) => ts.map((t) => (t.project_id === id ? { ...t, project_id: null } : t)))
    if (openProjectId === id) setOpenProjectId(null)
    setProjectEditor(null)
    showToast('项目已删除')
  }

  const handleCheckin = async (task: Task) => {
    try {
      const created = await completeTask(task, today)
      setCompletions((cs) => [created, ...cs])
      showToast('打卡成功')
    } catch (e) {
      showToast(`打卡失败：${(e as Error)?.message ?? '网络异常'}`)
    }
  }

  /** APK 里用系统相册/相机选头像（网页的 file input 在部分手机 WebView 里没反应） */
  const pickAvatarNative = async () => {
    try {
      const photo = await Camera.getPhoto({
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Prompt, // 弹原生面板：拍照 / 从相册选
        quality: 80,
        width: 512,
        height: 512,
      })
      if (!photo?.dataUrl) return
      const dataUrl = await dataUrlToAvatarDataUrl(photo.dataUrl, 128)
      await saveProfile({ avatar: dataUrl })
      setProfile((p) => (p ? { ...p, avatar: dataUrl } : { owner_id: '', display_name: null, avatar: dataUrl, theme: null }))
      showToast('头像已更新')
    } catch (e: any) {
      const msg = String(e?.message ?? e ?? '')
      if (/cancel/i.test(msg)) return // 用户取消，不算错误
      showToast(`设置头像失败：${msg || '未知错误'}`)
    }
  }

  const handlePickAvatar = async (file: File | undefined) => {
    if (!file) return
    try {
      const dataUrl = await fileToAvatarDataUrl(file, 128)
      await saveProfile({ avatar: dataUrl })
      setProfile((p) => (p ? { ...p, avatar: dataUrl } : { owner_id: '', display_name: null, avatar: dataUrl, theme: null }))
      showToast('头像已更新')
    } catch (e) {
      showToast(`设置头像失败：${(e as Error)?.message ?? '未知错误'}`)
    }
  }

  const openAvatarPicker = () => {
    if (Capacitor.isNativePlatform()) {
      void pickAvatarNative()
    } else {
      fileRef.current?.click()
    }
  }

  /* ---------------- 随手记 ---------------- */

  const openNoteCreate = () => {
    setNoteEditor({ mode: 'create', draft: { title: '', content: '', tags: [], pinned: false } })
  }

  const openNoteEdit = (note: Note) => {
    setNoteEditor({
      mode: 'edit',
      note,
      draft: {
        title: note.title,
        content: note.content ?? '',
        tags: note.tags ?? [],
        pinned: note.pinned,
      },
    })
  }

  const handleSaveNote = async (draft: NoteDraft) => {
    if (!noteEditor) return
    if (noteEditor.mode === 'create') {
      const created = await createNote(draft)
      setNotes((ns) => [created, ...ns])
      showToast('已记下')
    } else if (noteEditor.note) {
      const updated = await updateNote(noteEditor.note.id, draft)
      if (updated) {
        setNotes((ns) => ns.map((n) => (n.id === updated.id ? updated : n)))
        showToast('已保存')
      }
    }
    setNoteEditor(null)
  }

  const handleDeleteNote = async () => {
    if (!noteEditor?.note) return
    const id = noteEditor.note.id
    await deleteNote(id)
    setNotes((ns) => ns.filter((n) => n.id !== id))
    setNoteEditor(null)
    showToast('已删除')
  }

  const handleSignOut = async () => {
    setShowMe(false)
    await signOut()
    setAuthed(false)
    setTasks([])
    setCompletions([])
    setProjects([])
    setProfile(null)
  }

  /* ---------------- 主题 / 用户名 ---------------- */

  const applyTheme = async (key: string) => {
    setTheme(key)
    try {
      await saveProfile({ theme: key })
      setProfile((p) => (p ? { ...p, theme: key } : p))
    } catch {
      // 云端没存上也无妨，本地缓存已生效
    }
  }

  const saveDisplayName = async () => {
    const name = nameInput.trim()
    if (!name) return
    try {
      await saveProfile({ display_name: name })
      setProfile((p) => (p ? { ...p, display_name: name } : p))
      setNameInput('')
      showToast('用户名已保存')
    } catch (e) {
      showToast(`保存失败：${(e as Error)?.message ?? '未知错误'}`)
    }
  }

  /* ---------------- 批量管理 ---------------- */

  type BatchKind = 'task' | 'project' | 'note'
  const [batchKind, setBatchKind] = useState<BatchKind>('task')

  const enterBatch = (id: number, kind: BatchKind = 'task') => {
    setBatchKind(kind)
    setBatchMode(true)
    setBatchIds([id])
    showToast('已进入批量管理，点卡片多选')
  }

  const exitBatch = () => {
    setBatchMode(false)
    setBatchIds([])
  }

  const toggleBatchId = (id: number) => {
    setBatchIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  }

  /** 当前批量模式下可勾选的全部 id */
  const visibleBatchIds: number[] = useMemo(() => {
    if (batchKind === 'project') return projects.filter((p) => !p.archived).map((p) => p.id)
    if (batchKind === 'note') return notes.map((n) => n.id)
    if (view === 'plan') {
      return tasks
        .filter(
          (t) =>
            !t.archived &&
            (occursOn(t, planDate) || completions.some((c) => c.task_id === t.id && c.date === planDate)),
        )
        .map((t) => t.id)
    }
    return todayItems.map((i) => i.task.id)
  }, [batchKind, projects, notes, view, tasks, planDate, completions, todayItems])

  const toggleBatchAll = () => {
    const allIn = visibleBatchIds.length > 0 && visibleBatchIds.every((id) => batchIds.includes(id))
    setBatchIds(
      allIn ? batchIds.filter((id) => !visibleBatchIds.includes(id)) : Array.from(new Set([...batchIds, ...visibleBatchIds])),
    )
  }

  /** 当前批量模式所在列表的全部任务（今天视图或计划视图选中的那天） */
  const visibleBatchTasks: Task[] = useMemo(() => {
    if (view === 'plan') {
      return tasks.filter(
        (t) => !t.archived && (occursOn(t, planDate) || completions.some((c) => c.task_id === t.id && c.date === planDate)),
      )
    }
    return todayItems.map((i) => i.task)
  }, [view, tasks, planDate, completions, todayItems])

  const batchComplete = async () => {
    if (batchIds.length === 0 || batchBusy || batchKind !== 'task') return
    const date = view === 'plan' ? planDate : today
    setBatchBusy(true)
    try {
      const selected = tasks.filter((t) => batchIds.includes(t.id) && !t.archived)
      const doneSet = new Set(completions.filter((c) => c.date === date).map((c) => c.task_id))
      const pending = selected.filter((t) => !doneSet.has(t.id))
      const created: Completion[] = []
      for (const t of pending) {
        created.push(await completeTask(t, date))
      }
      setCompletions((cs) => [...created, ...cs])
      haptic([10, 40, 16])
      showToast(`已完成 ${created.length} 件`)
      exitBatch()
    } catch (e) {
      showToast(`批量完成失败：${(e as Error)?.message ?? '网络异常'}`)
    } finally {
      setBatchBusy(false)
    }
  }

  const batchDelete = async () => {
    if (batchIds.length === 0 || batchBusy) return
    const noun = batchKind === 'project' ? '项目' : batchKind === 'note' ? '随手记' : '任务'
    if (batchKind === 'project') {
      if (!window.confirm(`确定归档选中的 ${batchIds.length} 个项目吗？（归档后不再显示，数据保留）`)) return
    } else if (batchKind === 'note') {
      if (!window.confirm(`确定删除选中的 ${batchIds.length} 条随手记吗？`)) return
    } else {
      if (!window.confirm(`确定删除选中的 ${batchIds.length} 项任务吗？（历史完成记录会保留）`)) return
    }
    setBatchBusy(true)
    try {
      if (batchKind === 'project') {
        for (const id of batchIds) {
          await archiveProject(id, true)
        }
        setProjects((ps) => ps.map((p) => (batchIds.includes(p.id) ? { ...p, archived: true } : p)))
      } else if (batchKind === 'note') {
        for (const id of batchIds) {
          await deleteNote(id)
        }
        setNotes((ns) => ns.filter((n) => !batchIds.includes(n.id)))
      } else {
        for (const id of batchIds) {
          await deleteTask(id)
        }
        setTasks((ts) => ts.filter((t) => !batchIds.includes(t.id)))
      }
      showToast(`已处理 ${batchIds.length} 个${noun}`)
      exitBatch()
    } catch (e) {
      showToast(`批量操作失败：${(e as Error)?.message ?? '网络异常'}`)
      void reload()
    } finally {
      setBatchBusy(false)
    }
  }

  if (authed === null || (authed && loading)) {
    return (
      <div className="app">
        <div className="loading">正在加载…</div>
      </div>
    )
  }

  if (!authed) {
    return (
      <AuthScreen
        onSignedIn={() => {
          setAuthed(true)
          void reload()
        }}
      />
    )
  }

  const openCreate = () => {
    if (batchMode) return
    const schedule = view === 'long' ? 'someday' : 'once'
    const draft = blankDraft(schedule)
    // 计划视图里选了某天 → 新任务默认排在那天
    if (view === 'plan') {
      draft.due_date = planDate
      draft.anchor_date = planDate
    }
    setEditor({ mode: 'create', draft })
  }

  const openEditTask = (task: Task) => {
    setEditor({ mode: 'edit', task, draft: draftFromTask(task) })
  }

  const openProject = (p: Project) => {
    setOpenProjectId(p.id)
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__row">
          <div>
            <div className="brand">
              <span className="brand__mark">✓</span>DoIT
            </div>
            <h1 className="topbar__date">{fullLabel(today)}</h1>
            <p className="topbar__greet">
              {totalToday === 0
                ? profile?.display_name
                  ? `${profile.display_name}，今天还没有安排`
                  : '今天还没有安排'
                : doneToday === totalToday
                ? profile?.display_name
                  ? `${profile.display_name}，今天的都做完了，厉害`
                  : '今天的都做完了，厉害'
                : `还有 ${totalToday - doneToday} 件待完成`}
            </p>
          </div>
          <button className="topbar__me" onClick={() => setShowMe(true)} aria-label="我的账号">
            {profile?.avatar ? (
              <img className="topbar__avatar" src={profile.avatar} alt="头像" />
            ) : (
              <span className="topbar__me-text">{(profile?.display_name || email || '我').slice(0, 1).toUpperCase()}</span>
            )}
          </button>
        </div>

        <div className="topbar__progress">
          <div className="progress-line">
            <div className="progress-line__fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="progress-meta">
            <span>
              今日进度 {doneToday}/{totalToday}
            </span>
            <span>{pct}%</span>
          </div>
        </div>
      </header>

      <main className="app__body">
        {view === 'today' ? (
          <TodayView
            items={todayItems}
            projects={projects}
            today={today}
            onToggle={toggleToday}
            onEdit={(i) => openEditTask(i.task)}
            selectMode={batchMode}
            selectedIds={batchIds}
            onLongPress={enterBatch}
            onSelectToggle={toggleBatchId}
          />
        ) : null}

        {view === 'plan' ? (
          <PlanView
            tasks={tasks}
            projects={projects}
            completions={completions}
            onToggle={toggleForDate}
            onEditTask={openEditTask}
            selected={planDate}
            onSelect={setPlanDate}
            selectMode={batchMode}
            selectedIds={batchIds}
            onLongPress={enterBatch}
            onSelectToggle={toggleBatchId}
            onOpenProject={(p) => {
              openProject(p)
              setView('project')
            }}
          />
        ) : null}

        {view === 'project' ? (
          <ProjectView
            projects={projects}
            tasks={tasks}
            completions={completions}
            openId={openProjectId}
            onOpen={setOpenProjectId}
            onCreate={() => setProjectEditor({ mode: 'create', draft: blankProject() })}
            onEditProject={(p) =>
              setProjectEditor({
                mode: 'edit',
                project: p,
                draft: {
                  title: p.title,
                  note: p.note ?? '',
                  color: p.color,
                  start_date: p.start_date,
                  end_date: p.end_date,
                },
              })
            }
            onAddSub={(p) => setEditor({ mode: 'create', draft: blankDraft('once', p.id) })}
            onEditTask={openEditTask}
            onToggleSub={(task, date, completion) => void toggleForDate(task, date, completion)}
            selectMode={batchMode}
            selectedIds={batchIds}
            onLongPress={(id) => enterBatch(id, 'project')}
            onSelectToggle={toggleBatchId}
          />
        ) : null}

        {view === 'long' ? (
          <LongTermView
            tasks={longTasks}
            completions={completions}
            onCheckin={handleCheckin}
            onEdit={openEditTask}
            selectMode={batchMode}
            selectedIds={batchIds}
            onLongPress={(id) => enterBatch(id, 'task')}
            onSelectToggle={toggleBatchId}
          />
        ) : null}

        {view === 'notes' ? (
          <NotesView
            notes={notes}
            onOpen={openNoteEdit}
            onCreate={openNoteCreate}
            selectMode={batchMode}
            selectedIds={batchIds}
            onLongPress={(id) => enterBatch(id, 'note')}
            onSelectToggle={toggleBatchId}
          />
        ) : null}

        {view === 'history' ? (
          <HistoryView
            completions={completions}
            displayName={profile?.display_name ?? undefined}
            onUndo={async (c) => {
              await uncompleteTask(c.id)
              setCompletions((cs) => cs.filter((x) => x.id !== c.id))
              showToast('已撤销')
            }}
          />
        ) : null}
      </main>

      {batchMode ? (
        <BatchBar
          count={batchIds.length}
          busy={batchBusy}
          completeText={batchKind === 'task' ? '完成' : null}
          deleteText={batchKind === 'project' ? '归档' : '删除'}
          onToggleAll={toggleBatchAll}
          onComplete={() => void batchComplete()}
          onDelete={() => void batchDelete()}
          onExit={exitBatch}
        />
      ) : null}

      <QuickAdd
        onTask={openCreate}
        onProject={() => setProjectEditor({ mode: 'create', draft: blankProject() })}
        onNote={openNoteCreate}
      />

      <TabBar
        active={view}
        onChange={(v) => {
          exitBatch()
          setView(v)
        }}
      />

      {showMe ? (
        <div className="sheet">
          <div className="sheet__mask" onClick={() => setShowMe(false)} />
          <div className="sheet__panel">
            <div className="sheet__handle" />
            <div className="sheet__head">
              <div className="sheet__title">我的账号</div>
              <button className="sheet__close" onClick={() => setShowMe(false)}>
                关闭
              </button>
            </div>

            <div className="me">
              <button className="me__avatar" onClick={openAvatarPicker}>
                {profile?.avatar ? (
                  <img src={profile.avatar} alt="头像" />
                ) : (
                  <span>{(profile?.display_name || email || '我').slice(0, 1).toUpperCase()}</span>
                )}
                <span className="me__edit">换</span>
              </button>
              <div className="me__info">
                <div className="me__name">{profile?.display_name || '未设置用户名'}</div>
                <div className="me__email">{email || '已登录'}</div>
                <button className="me__link" onClick={openAvatarPicker}>
                  更换头像
                </button>
              </div>
            </div>

            {/* 用户名 */}
            <div className="field">
              <div className="field__label">用户名</div>
              <div className="name-row">
                <input
                  className="input"
                  placeholder="想让大家怎么称呼你？"
                  maxLength={20}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void saveDisplayName()
                  }}
                />
                <button className="btn btn--primary name-row__btn" onClick={() => void saveDisplayName()}>
                  保存
                </button>
              </div>
              <div className="hint">会显示在首页问候和周小结里</div>
            </div>

            {/* 主题色 */}
            <div className="field">
              <div className="field__label">主题色 · 莫兰迪淡色系列</div>
              <div className="theme-row">
                {THEMES.map((t) => (
                  <button
                    key={t.key}
                    className={theme === t.key ? 'theme-dot theme-dot--on' : 'theme-dot'}
                    onClick={() => void applyTheme(t.key)}
                    aria-label={t.name}
                  >
                    <span className="theme-dot__inner" style={{ background: `linear-gradient(135deg, ${t.accent}, ${t.soft})` }} />
                    <span className="theme-dot__name">{t.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                void handlePickAvatar(e.target.files?.[0])
                e.target.value = ''
              }}
            />

            <div className="notify-check">
              <div className="notify-check__title">提醒可靠性</div>
              <div className="notify-check__desc">
                提醒是 App 内置的：到点由系统弹出通知并振动，关掉软件、清后台也会响。
                如果没弹，先「发测试通知」验证；仍不行点「电池白名单」（防止手机杀后台拦截通知）。
              </div>
              <div className="notify-check__row" style={{ marginBottom: 8 }}>
                <button
                  className="btn"
                  onClick={async () => {
                    const info = await notificationDiagnostics()
                    showToast(info)
                  }}
                >
                  检查权限
                </button>
                <button
                  className="btn btn--primary"
                  onClick={async () => {
                    const r = await sendTestNotification()
                    showToast(r.ok ? '5 秒后会弹一条测试通知' : `测试失败：${r.reason ?? '未知'}`)
                  }}
                >
                  发测试通知
                </button>
              </div>
              <div className="notify-check__row">
                <button
                  className="btn"
                  onClick={async () => {
                    if (!Capacitor.isNativePlatform()) {
                      showToast('网页版不支持，装 APK 才有')
                      return
                    }
                    try {
                      const cur = await DoitBridge.isBatteryIgnored()
                      if (cur.ignored) {
                        showToast('已在电池白名单里 ✅')
                        return
                      }
                      await DoitBridge.requestBatteryIgnore()
                      showToast('请在弹窗里选择「允许」')
                    } catch (e) {
                      const msg = (e as Error)?.message ?? '未知'
                      showToast(
                        /not implemented/i.test(msg)
                          ? '当前 APK 版本太旧，请安装 v2.1 以上版本'
                          : `跳转失败：${msg}`,
                      )
                    }
                  }}
                >
                  电池白名单
                </button>
                <button
                  className="btn"
                  onClick={async () => {
                    if (!Capacitor.isNativePlatform()) {
                      showToast('网页版不支持，装 APK 才有')
                      return
                    }
                    try {
                      await DoitBridge.showAlarms()
                    } catch (e) {
                      showToast(`打开时钟失败：${(e as Error)?.message ?? '未知'}`)
                    }
                  }}
                >
                  查看闹钟
                </button>
              </div>
            </div>

            <p className="hint" style={{ marginBottom: 14 }}>
              任务保存在云端，换设备用同一个邮箱登录就能看到。
            </p>
            <button className="btn btn--block" onClick={() => void reload()}>
              立即同步最新数据
            </button>
            <button
              className="btn btn--danger btn--block"
              style={{ marginTop: 10 }}
              onClick={handleSignOut}
            >
              退出登录
            </button>
          </div>
        </div>
      ) : null}

      {editor ? (
        <TaskEditor
          mode={editor.mode}
          initial={editor.draft}
          projects={projects}
          onSave={handleSaveTask}
          onDelete={editor.mode === 'edit' ? handleDeleteTask : undefined}
          onClose={() => setEditor(null)}
        />
      ) : null}

      {projectEditor ? (
        <ProjectEditor
          mode={projectEditor.mode}
          initial={projectEditor.draft}
          onSave={handleSaveProject}
          onDelete={projectEditor.mode === 'edit' ? handleDeleteProject : undefined}
          onClose={() => setProjectEditor(null)}
        />
      ) : null}

      {noteEditor ? (
        <NoteEditor
          mode={noteEditor.mode}
          initial={noteEditor.draft}
          knownTags={Array.from(new Set(notes.flatMap((n) => n.tags ?? [])))}
          onSave={handleSaveNote}
          onDelete={noteEditor.mode === 'edit' ? handleDeleteNote : undefined}
          onClose={() => setNoteEditor(null)}
        />
      ) : null}

      {toast ? <div className="toast">{toast}</div> : null}
    </div>
  )
}
