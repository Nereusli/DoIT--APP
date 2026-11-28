import { useMemo } from 'react'
import { Project, Task, Completion } from '../types'
import { colorOf } from '../lib/colors'
import { mdLabel, fullLabel, daysBetween, todayStr } from '../lib/date'
import { tasksOfProject } from '../lib/recurrence'
import { useLongPress } from '../lib/longpress'
import TaskRow from './TaskRow'

interface Props {
  projects: Project[]
  tasks: Task[]
  completions: Completion[]
  onCreate: () => void
  onEditProject: (p: Project) => void
  onAddSub: (p: Project) => void
  onEditTask: (t: Task) => void
  onToggleSub: (task: Task, date: string, completion?: Completion) => void
  /** 当前打开的项目（由 App 控制，方便从计划视图跳进来） */
  openId: number | null
  onOpen: (id: number | null) => void
  /** 批量管理模式 */
  selectMode?: boolean
  selectedIds?: number[]
  onLongPress?: (projectId: number) => void
  onSelectToggle?: (projectId: number) => void
}

export function completionKey(taskId: number, date: string) {
  return `${taskId}:${date}`
}

/** 项目卡片（列表模式）：长按进批量管理 */
function ProjectCard({
  project,
  pctMeta,
  selected,
  selectMode,
  onOpen,
  onLongPress,
  onSelectToggle,
}: {
  project: Project
  pctMeta: { color: ReturnType<typeof colorOf>; pct: number; meta: string }
  selected: boolean
  selectMode?: boolean
  onOpen: (id: number) => void
  onLongPress?: (projectId: number) => void
  onSelectToggle?: (projectId: number) => void
}) {
  const { color, pct, meta } = pctMeta
  const press = useLongPress(
    selectMode ? undefined : onLongPress ? () => onLongPress(project.id) : undefined,
    () => {
      if (selectMode && onSelectToggle) onSelectToggle(project.id)
      else onOpen(project.id)
    },
  )

  return (
    <button
      className={['projcard', selectMode ? 'projcard--pick' : '', selected ? 'task--selected' : '']
        .filter(Boolean)
        .join(' ')}
      style={{ borderLeftColor: color.main }}
      {...(selectMode || onLongPress ? press : {})}
    >
      {selectMode ? (
        <span className={selected ? 'task__pick task__pick--on' : 'task__pick'}>✓</span>
      ) : null}
      <div className="projcard__top">
        <span className="projcard__title">{project.title}</span>
        <span className="projcard__pct" style={{ color: color.ink }}>
          {pct}%
        </span>
      </div>
      <div className="projcard__meta">{meta}</div>
      <div className="projcard__bar">
        <span style={{ width: `${pct}%`, background: color.main }} />
      </div>
    </button>
  )
}

export default function ProjectView({
  projects,
  tasks,
  completions,
  onCreate,
  onEditProject,
  onAddSub,
  onEditTask,
  onToggleSub,
  openId,
  onOpen,
  selectMode,
  selectedIds,
  onLongPress,
  onSelectToggle,
}: Props) {
  const today = todayStr()

  const doneSet = useMemo(
    () => new Set(completions.map((c) => completionKey(c.task_id, c.date))),
    [completions],
  )

  const active = projects.filter((p) => !p.archived)
  const open = active.find((p) => p.id === openId) ?? null

  if (open) {
    const color = colorOf(open.color)
    const subs = tasksOfProject(tasks, open.id)
    const doneCount = subs.filter((t) => t.due_date && doneSet.has(completionKey(t.id, t.due_date))).length
    const pct = subs.length === 0 ? 0 : Math.round((doneCount / subs.length) * 100)
    const span = daysBetween(open.start_date, open.end_date) + 1

    // 按日期分组
    const groups = new Map<string, Task[]>()
    for (const t of subs) {
      const key = t.due_date ?? '未排期'
      const arr = groups.get(key) ?? []
      arr.push(t)
      groups.set(key, arr)
    }
    const groupKeys = [...groups.keys()].sort((a, b) => {
      if (a === '未排期') return 1
      if (b === '未排期') return -1
      return a.localeCompare(b)
    })

    return (
      <div className="sheet">
        <div className="sheet__mask" onClick={() => onOpen(null)} />
        <div className="sheet__panel">
          <div className="sheet__head sheet__head--sticky">
            <button className="sheet__close" onClick={() => onOpen(null)}>
              返回
            </button>
            <div className="sheet__title">{open.title}</div>
            <button className="sheet__save" onClick={() => onEditProject(open)}>
              编辑
            </button>
          </div>

          <div className="projdetail__meta" style={{ borderLeftColor: color.main }}>
            <div className="projdetail__range">
              {mdLabel(open.start_date)} → {mdLabel(open.end_date)} · 共 {span} 天
            </div>
            <div className="projdetail__bar">
              <span style={{ width: `${pct}%`, background: color.main }} />
            </div>
            <div className="projdetail__count">
              已完成 {doneCount} / {subs.length} 项 · {pct}%
            </div>
          </div>

          {open.note ? <p className="projdetail__note">{open.note}</p> : null}

          {subs.length === 0 ? (
            <div className="empty">
              <div className="empty__title">这个项目还没有子任务</div>
              <div>把大目标拆成每天能做完的小事，做起来才有进度感</div>
            </div>
          ) : (
            groupKeys.map((key) => (
              <div className="section" key={key}>
                <div className="section__head">
                  <span className="section__title">
                    {key === '未排期' ? '未排期' : key === today ? `今天 · ${mdLabel(key)}` : fullLabel(key)}
                  </span>
                  <span className="section__count">{groups.get(key)!.length}</span>
                </div>
                {groups.get(key)!.map((t) => {
                  const date = t.due_date ?? today
                  const completion = completions.find(
                    (c) => c.task_id === t.id && c.date === date,
                  )
                  return (
                    <TaskRow
                      key={t.id}
                      task={t}
                      done={!!completion}
                      doneAt={completion?.done_at}
                      today={date}
                      onToggle={() => onToggleSub(t, date, completion)}
                      onEdit={() => onEditTask(t)}
                    />
                  )
                })}
              </div>
            ))
          )}

          <button
            className="btn btn--primary btn--block"
            style={{ marginTop: 14 }}
            onClick={() => onAddSub(open)}
          >
            ＋ 给项目加一件具体的事
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="section">
      <div className="section__head">
        <span className="section__title">项目</span>
        <span className="section__count">{active.length}</span>
      </div>

      {active.length === 0 ? (
        <div className="empty">
          <div className="empty__title">还没有项目</div>
          <div>比如「两个月写完论文」，建个项目就能看到整体进度</div>
        </div>
      ) : (
        active.map((p) => {
          const color = colorOf(p.color)
          const subs = tasksOfProject(tasks, p.id)
          const doneCount = subs.filter(
            (t) => t.due_date && doneSet.has(completionKey(t.id, t.due_date)),
          ).length
          const pct = subs.length === 0 ? 0 : Math.round((doneCount / subs.length) * 100)
          const span = daysBetween(p.start_date, p.end_date) + 1
          return (
            <ProjectCard
              key={p.id}
              project={p}
              pctMeta={{
                color,
                pct,
                meta: `${mdLabel(p.start_date)} – ${mdLabel(p.end_date)} · ${span} 天 · ${doneCount}/${subs.length} 项`,
              }}
              selectMode={selectMode}
              selected={(selectedIds ?? []).includes(p.id)}
              onOpen={onOpen}
              onLongPress={onLongPress}
              onSelectToggle={onSelectToggle}
            />
          )
        })
      )}

      {selectMode ? null : (
        <button className="newproject" onClick={onCreate}>
          <span className="newproject__plus">+</span>
          <span className="newproject__text">
            <span className="newproject__title">新建项目</span>
            <span className="newproject__sub">跨多天的目标，例如「两个月写完论文」</span>
          </span>
        </button>
      )}
    </div>
  )
}
