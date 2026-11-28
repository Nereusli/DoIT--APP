import { cloud } from './cloud'
import { Task, Completion, TaskDraft, Project, ProjectDraft, Profile, Note, NoteDraft } from '../types'

/**
 * 云端 SDK 的查询构造器本身是 supabase 风格，这里放宽类型，
 * 由我们自己用 Task / Completion 约束数据结构，避免每处都要写类型断言。
 */
const db = cloud.database as any

/** 把 { data, error } 这种返回统一成 throw 风格，调用处更清爽 */
function unwrap<T>(res: { data: T; error: any }): T {
  if (res.error) throw new Error(res.error.message ?? '请求失败')
  return res.data
}

export async function loadTasks(): Promise<Task[]> {
  const res = await db.from('tasks').select('*').order('sort_order', { ascending: true })
  const rows = unwrap<Task[]>(res) ?? []
  return rows
}

export async function loadCompletions(): Promise<Completion[]> {
  const res = await db.from('completions').select('*').order('done_at', { ascending: false }).limit(800)
  const rows = unwrap<Completion[]>(res) ?? []
  return rows
}

export async function loadProjects(): Promise<Project[]> {
  const res = await db.from('projects').select('*').order('start_date', { ascending: true })
  const rows = unwrap<Project[]>(res) ?? []
  return rows
}

function rowFromDraft(d: TaskDraft) {
  return {
    title: d.title.trim(),
    note: d.note.trim() ? d.note.trim() : null,
    schedule: d.schedule,
    priority: d.priority,
    start_time: d.start_time ? d.start_time : null,
    due_time: d.due_time ? d.due_time : null,
    weekdays: d.schedule === 'weekly' ? d.weekdays : null,
    interval_days: d.schedule === 'interval' ? Math.max(1, Number(d.interval_days) || 1) : null,
    anchor_date: d.schedule === 'interval' ? d.anchor_date || null : null,
    due_date: d.schedule === 'once' ? d.due_date || null : null,
    alarm_sync: !!d.alarm_sync,
    project_id: d.project_id ?? null,
  }
}

export async function createTask(draft: TaskDraft, sortOrder: number): Promise<Task> {
  const payload = { ...rowFromDraft(draft), sort_order: sortOrder, archived: false }
  const res = await db.from('tasks').insert(payload).select()
  const rows = unwrap<Task[]>(res)
  const created = rows?.[0]
  if (!created) throw new Error('创建失败，请重试')
  return created
}

export async function updateTask(id: number, draft: TaskDraft): Promise<Task | null> {
  const res = await db.from('tasks').update(rowFromDraft(draft)).eq('id', id).select()
  const rows = unwrap<Task[]>(res)
  return rows?.[0] ?? null
}

export async function deleteTask(id: number): Promise<void> {
  const res = await db.from('tasks').delete().eq('id', id).select()
  const rows = unwrap<Task[]>(res)
  if (!rows || rows.length === 0) throw new Error('删除失败，任务可能已不存在')
}

export async function archiveTask(id: number, archived: boolean): Promise<void> {
  await db.from('tasks').update({ archived }).eq('id', id).select()
}

/** 打卡：记一条完成记录 */
export async function completeTask(task: Task, date: string): Promise<Completion> {
  const res = await db
    .from('completions')
    .insert({ task_id: task.id, date, title: task.title, done_at: new Date().toISOString() })
    .select()
  const rows = unwrap<Completion[]>(res)
  const created = rows?.[0]
  if (!created) throw new Error('记录失败，请重试')
  return created
}

/** 取消打卡 */
export async function uncompleteTask(completionId: number): Promise<void> {
  await db.from('completions').delete().eq('id', completionId).select()
}

/* ---------------- 项目 ---------------- */

function projectRow(d: ProjectDraft) {
  return {
    title: d.title.trim(),
    note: d.note.trim() ? d.note.trim() : null,
    color: d.color,
    start_date: d.start_date,
    end_date: d.end_date,
  }
}

export async function createProject(draft: ProjectDraft): Promise<Project> {
  const res = await db.from('projects').insert({ ...projectRow(draft), archived: false }).select()
  const rows = unwrap<Project[]>(res)
  const created = rows?.[0]
  if (!created) throw new Error('创建失败，请重试')
  return created
}

export async function updateProject(id: number, draft: ProjectDraft): Promise<Project | null> {
  const res = await db.from('projects').update(projectRow(draft)).eq('id', id).select()
  const rows = unwrap<Project[]>(res)
  return rows?.[0] ?? null
}

export async function deleteProject(id: number): Promise<void> {
  const res = await db.from('projects').delete().eq('id', id).select()
  const rows = unwrap<Project[]>(res)
  if (!rows || rows.length === 0) throw new Error('删除失败，项目可能已不存在')
}

export async function archiveProject(id: number, archived: boolean): Promise<void> {
  await db.from('projects').update({ archived }).eq('id', id).select()
}

/* ---------------- 用户资料 ---------------- */

export async function loadProfile(): Promise<Profile | null> {
  const res = await db.from('profiles').select('*').limit(1)
  const rows = unwrap<Profile[]>(res)
  return rows?.[0] ?? null
}

/** 头像、昵称、主题色都存一行，有就更新、没有就新建 */
export async function saveProfile(patch: {
  display_name?: string
  avatar?: string | null
  theme?: string
}): Promise<void> {
  const existing = await loadProfile()
  if (existing) {
    const res = await db
      .from('profiles')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('owner_id', existing.owner_id)
      .select()
    unwrap<Profile[]>(res)
  } else {
    const res = await db.from('profiles').insert(patch).select()
    unwrap<Profile[]>(res)
  }
}

/* ---------------- 随手记 ---------------- */

export async function loadNotes(): Promise<Note[]> {
  const res = await db.from('notes').select('*').order('updated_at', { ascending: false }).limit(500)
  const rows = unwrap<Note[]>(res) ?? []
  return rows
}

function noteRow(d: NoteDraft) {
  return {
    title: d.title.trim(),
    content: d.content.trim() ? d.content.trim() : null,
    tags: d.tags.filter(Boolean),
    pinned: d.pinned,
    updated_at: new Date().toISOString(),
  }
}

export async function createNote(draft: NoteDraft): Promise<Note> {
  const res = await db.from('notes').insert(noteRow(draft)).select()
  const rows = unwrap<Note[]>(res)
  const created = rows?.[0]
  if (!created) throw new Error('创建失败，请重试')
  return created
}

export async function updateNote(id: number, draft: NoteDraft): Promise<Note | null> {
  const res = await db.from('notes').update(noteRow(draft)).eq('id', id).select()
  const rows = unwrap<Note[]>(res)
  return rows?.[0] ?? null
}

export async function deleteNote(id: number): Promise<void> {
  const res = await db.from('notes').delete().eq('id', id).select()
  const rows = unwrap<Note[]>(res)
  if (!rows || rows.length === 0) throw new Error('删除失败，笔记可能已不存在')
}

export async function getSession() {  const res = await cloud.auth.getSession()
  if (res.error) return null
  return res.data ?? null
}

export async function signOut() {
  await cloud.auth.signOut()
}
