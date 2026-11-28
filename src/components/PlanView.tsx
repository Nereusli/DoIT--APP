import { useMemo, useState } from 'react'
import { Task, Project, Completion } from '../types'
import { colorOf } from '../lib/colors'
import {
  addDays,
  currentWeek,
  todayStr,
  parseDate,
  toDateStr,
  mdLabel,
  weekdayOf,
  fullLabel,
  timeLabel,
} from '../lib/date'
import { occursOn } from '../lib/recurrence'
import TaskRow from './TaskRow'
import DayTimeline from './DayTimeline'

interface Props {
  tasks: Task[]
  projects: Project[]
  completions: Completion[]
  onToggle: (task: Task, date: string, completion?: Completion) => void
  onEditTask: (task: Task) => void
  onOpenProject: (p: Project) => void
  /** 选中的日期由 App 持有：点加号新建任务时默认用这一天 */
  selected: string
  onSelect: (date: string) => void
  /** 批量管理模式（只对选中日期的议程生效） */
  selectMode?: boolean
  selectedIds?: number[]
  onLongPress?: (taskId: number) => void
  onSelectToggle?: (taskId: number) => void
}

const WEEK_HEAD = ['一', '二', '三', '四', '五', '六', '日']

/** 某一天要做的任务（含完成状态） */
function itemsForDate(tasks: Task[], completions: Completion[], date: string) {
  const doneMap = new Map<number, Completion>()
  for (const c of completions) if (c.date === date) doneMap.set(c.task_id, c)

  const items: { task: Task; done: boolean; completion?: Completion }[] = []
  for (const task of tasks) {
    if (task.archived) continue
    const done = doneMap.get(task.id)
    if (done) {
      items.push({ task, done: true, completion: done })
    } else if (occursOn(task, date)) {
      items.push({ task, done: false })
    }
  }
  items.sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    const ta = a.task.due_time ?? '99:99'
    const tb = b.task.due_time ?? '99:99'
    if (ta !== tb) return ta < tb ? -1 : 1
    return a.task.sort_order - b.task.sort_order || a.task.id - b.task.id
  })
  return items
}

export default function PlanView({
  tasks,
  projects,
  completions,
  onToggle,
  onEditTask,
  onOpenProject,
  selected,
  onSelect,
  selectMode,
  selectedIds,
  onLongPress,
  onSelectToggle,
}: Props) {
  const today = todayStr()
  const [mode, setMode] = useState<'week' | 'month'>('week')
  const [anchor, setAnchor] = useState(selected)
  /** 周视图里展开子任务的项目 */
  const [expanded, setExpanded] = useState<number[]>([])

  const toggleExpand = (id: number) =>
    setExpanded((es) => (es.includes(id) ? es.filter((x) => x !== id) : [...es, id]))

  const weekDays = useMemo(() => currentWeek(anchor), [anchor])

  const monthDays = useMemo(() => {
    const d = parseDate(anchor)
    const firstStr = toDateStr(new Date(d.getFullYear(), d.getMonth(), 1))
    const w = weekdayOf(firstStr)
    const back = w === 0 ? 6 : w - 1
    const gridStart = addDays(firstStr, -back)
    return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  }, [anchor])

  const days = mode === 'week' ? weekDays : monthDays

  /** 和给定区间有交集的项目 */
  const visibleProjects = useMemo(() => {
    const from = days[0]
    const to = days[days.length - 1]
    return projects.filter(
      (p) => !p.archived && p.start_date <= to && p.end_date >= from,
    )
  }, [projects, days])

  const anchorDate = parseDate(anchor)
  const monthLabel = `${anchorDate.getFullYear()}年${anchorDate.getMonth() + 1}月`

  const shift = (dir: -1 | 1) => {
    if (mode === 'week') {
      const next = addDays(anchor, dir * 7)
      setAnchor(next)
      onSelect(next)
    } else {
      const d = parseDate(anchor)
      const target = new Date(d.getFullYear(), d.getMonth() + dir, 1)
      const s = toDateStr(target)
      setAnchor(s)
      onSelect(s)
    }
  }

  const gotoToday = () => {
    setAnchor(today)
    onSelect(today)
  }

  const dayItems = itemsForDate(tasks, completions, selected)

  /** 项目在某个日期是否进行中 */
  const projectOn = (p: Project, date: string) => p.start_date <= date && p.end_date >= date

  /** 项目名查表，用于给任务打标 */
  const projectNameOf = (id: number | null) =>
    id === null ? undefined : projects.find((p) => p.id === id)?.title
  const projectColorOf = (id: number | null) =>
    id === null ? undefined : colorOf(projects.find((p) => p.id === id)?.color).main

  const railMonth = parseDate(anchor).getMonth() + 1
  const railYear = parseDate(anchor).getFullYear()

  return (
    <div className="plan">
      <div className="plan__bar">
        <button className="plan__nav" onClick={() => shift(-1)} aria-label="上一页">
          ‹
        </button>
        <div className="plan__label">
          {mode === 'week' ? `${mdLabel(weekDays[0])} – ${mdLabel(weekDays[6])}` : monthLabel}
        </div>
        <button className="plan__nav" onClick={() => shift(1)} aria-label="下一页">
          ›
        </button>
        <div className="plan__switch">
          <button
            className={mode === 'week' ? 'plan__seg plan__seg--on' : 'plan__seg'}
            onClick={() => setMode('week')}
          >
            周
          </button>
          <button
            className={mode === 'month' ? 'plan__seg plan__seg--on' : 'plan__seg'}
            onClick={() => setMode('month')}
          >
            月
          </button>
        </div>
      </div>

      {/* 一张卡片：左边大月份，右边日历 + 推进中的项目 */}
      <div className="plan__card">
        <div className="plan__rail">
          <span className="plan__rail-num">{railMonth}</span>
          <span className="plan__rail-unit">月</span>
          <span className="plan__rail-year">{railYear}</span>
        </div>

        <div className="plan__main">
          {mode === 'week' ? (
            <div className="daystrip daystrip--flat">
              {weekDays.map((d) => {
                const count = itemsForDate(tasks, completions, d).length
                const on = d === selected
                return (
                  <button
                    key={d}
                    className={on ? 'daystrip__col daystrip__col--on' : 'daystrip__col'}
                    onClick={() => onSelect(d)}
                  >
                    <span className="daystrip__w">{WEEK_HEAD[(weekdayOf(d) + 6) % 7]}</span>
                    <span className={d === today ? 'daystrip__d daystrip__d--today' : 'daystrip__d'}>
                      {Number(d.slice(8))}
                    </span>
                    <span className="daystrip__dot">{count > 0 ? count : ''}</span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="monthgrid monthgrid--flat">
              <div className="monthgrid__head">
                {WEEK_HEAD.map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>
              <div className="monthgrid__body">
                {monthDays.map((d) => {
                  const inMonth = parseDate(d).getMonth() === anchorDate.getMonth()
                  const isToday = d === today
                  const isSel = d === selected
                  const dayProjects = projects
                    .filter((p) => !p.archived && projectOn(p, d))
                    .slice(0, 3)
                  const count = itemsForDate(tasks, completions, d).length
                  // 项目起始日 / 截止日：用项目同色系小标提示
                  const startP = projects.find((p) => !p.archived && p.start_date === d)
                  const endP = projects.find((p) => !p.archived && p.end_date === d)
                  return (
                    <button
                      key={d}
                      className={['mcell', inMonth ? '' : 'mcell--out', isSel ? 'mcell--sel' : '', isToday ? 'mcell--today' : '']
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => onSelect(d)}
                    >
                      <span className="mcell__d">
                        {Number(d.slice(8))}
                        {startP ? (
                          <span
                            className="mcell__flag"
                            style={{ background: colorOf(startP.color).soft, color: colorOf(startP.color).ink }}
                          >
                            始
                          </span>
                        ) : null}
                        {!startP && endP ? (
                          <span
                            className="mcell__flag mcell__flag--end"
                            style={{ background: colorOf(endP.color).soft, color: colorOf(endP.color).ink }}
                          >
                            末
                          </span>
                        ) : null}
                      </span>
                      <span className="mcell__dots">
                        {dayProjects.map((p) => (
                          <span
                            key={p.id}
                            className="mcell__dot"
                            style={{ background: colorOf(p.color).main }}
                          />
                        ))}
                      </span>
                      {count > 0 ? <span className="mcell__n">{count}</span> : null}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* 推进中的项目：紧跟日历下方，同一张卡片 */}
          {visibleProjects.length > 0 ? (
            <div className="plan__tracks">
              <div className="plan__tracks-head">
                {mode === 'week' ? '这一周在推进的项目' : '本月在推进的项目'}
                <span className="plan__tracks-count">{visibleProjects.length}</span>
              </div>
              {mode === 'week'
                ? visibleProjects.map((p) => {
                    const c = colorOf(p.color)
                    const open = expanded.includes(p.id)
                    // 项目本周的子任务（按截止日落在这一周内）
                    const weekSubs = tasks
                      .filter(
                        (t) =>
                          t.project_id === p.id &&
                          !t.archived &&
                          t.due_date &&
                          t.due_date >= weekDays[0] &&
                          t.due_date <= weekDays[6],
                      )
                      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''))
                    const doneMap = new Set(completions.map((x) => `${x.task_id}:${x.date}`))
                    return (
                      <div key={p.id} className="track track--split">
                        <button className="track__main" onClick={() => onOpenProject(p)}>
                          <div className="track__name">
                            {p.title}
                            {weekSubs.length > 0 ? (
                              <span className="track__count">
                                {weekSubs.filter((t) => !doneMap.has(`${t.id}:${t.due_date}`)).length} 项
                              </span>
                            ) : null}
                          </div>
                          <div className="track__row">
                            {weekDays.map((d) => (
                              <span
                                key={d}
                                className={projectOn(p, d) ? 'track__cell track__cell--on' : 'track__cell'}
                                style={projectOn(p, d) ? { background: c.main } : undefined}
                              />
                            ))}
                          </div>
                        </button>
                        <button
                          className={open ? 'track__chev track__chev--on' : 'track__chev'}
                          onClick={() => toggleExpand(p.id)}
                          aria-label={open ? '收起' : '展开'}
                        >
                          ›
                        </button>
                        {open ? (
                          weekSubs.length > 0 ? (
                            <div className="track__expand">
                              {weekSubs.map((t) => {
                                const done = doneMap.has(`${t.id}:${t.due_date}`)
                                const completion = completions.find(
                                  (x) => x.task_id === t.id && x.date === t.due_date,
                                )
                                return (
                                  <button
                                    key={t.id}
                                    className={done ? 'track__sub track__sub--done' : 'track__sub'}
                                    onClick={() => onToggle(t, t.due_date!, completion)}
                                  >
                                    <span className={done ? 'task__check task__check--done' : 'task__check'}>
                                      {done ? '✓' : ''}
                                    </span>
                                    <span className="track__sub-title">{t.title}</span>
                                    <span className="track__sub-date">
                                      周{WEEK_HEAD[(weekdayOf(t.due_date!) + 6) % 7]}
                                      {t.start_time ? ` ${t.start_time}` : ''}
                                    </span>
                                  </button>
                                )
                              })}
                            </div>
                          ) : (
                            <div className="track__expand">
                              <div className="track__empty">这个项目本周没有排子任务</div>
                            </div>
                          )
                        ) : null}
                      </div>
                    )
                  })
                : visibleProjects.map((p) => {
                    const c = colorOf(p.color)
                    const subs = tasks.filter((t) => t.project_id === p.id && !t.archived)
                    const doneSet = new Set(completions.map((x) => `${x.task_id}:${x.date}`))
                    const done = subs.filter((t) => t.due_date && doneSet.has(`${t.id}:${t.due_date}`)).length
                    const pct = subs.length === 0 ? 0 : Math.round((done / subs.length) * 100)
                    return (
                      <button key={p.id} className="projcard" style={{ borderLeftColor: c.main }} onClick={() => onOpenProject(p)}>
                        <div className="projcard__top">
                          <span className="projcard__title">{p.title}</span>
                          <span className="projcard__pct" style={{ color: c.ink }}>
                            {pct}%
                          </span>
                        </div>
                        <div className="projcard__meta">
                          {mdLabel(p.start_date)} – {mdLabel(p.end_date)} · {done}/{subs.length} 项
                        </div>
                        <div className="projcard__bar">
                          <span style={{ width: `${pct}%`, background: c.main }} />
                        </div>
                      </button>
                    )
                  })}
            </div>
          ) : (
            <div className="plan__tracks-empty">
              {mode === 'week' ? '这一周没有推进中的项目' : '本月没有推进中的项目'}
            </div>
          )}

          {/* 时间轴：叠在项目下面，按开始时间排这一天的安排 */}
          <div className="plan__timeline">
            <div className="plan__tracks-head">
              按时间 · {selected === today ? '今天' : fullLabel(selected)}
            </div>
            <DayTimeline
              items={dayItems.map((i) => ({ task: i.task, done: i.done }))}
              onEdit={onEditTask}
            />
          </div>
        </div>
      </div>

      <div className="section plan__agenda">
        <div className="section__head">
          <span className="section__title">
            {selected === today ? '今天' : fullLabel(selected)} · {dayItems.length} 件
          </span>
          <span className="section__spacer" />
          {selected !== today ? (
            <button className="section__toggle" onClick={gotoToday}>
              回到今天
            </button>
          ) : null}
        </div>

        {dayItems.length === 0 ? (
          <div className="empty">
            <div className="empty__title">这天没有安排</div>
            <div>可以放松一下，或者点 + 加一件事</div>
          </div>
        ) : (
          dayItems.map((i) => (
            <TaskRow
              key={i.task.id}
              task={i.task}
              done={i.done}
              doneAt={i.completion?.done_at}
              today={selected}
              projectName={projectNameOf(i.task.project_id)}
              projectColor={projectColorOf(i.task.project_id)}
              onToggle={() => onToggle(i.task, selected, i.completion)}
              onEdit={() => onEditTask(i.task)}
              selectMode={selectMode}
              selected={(selectedIds ?? []).includes(i.task.id)}
              onSelectToggle={onSelectToggle ? () => onSelectToggle(i.task.id) : undefined}
              onLongPress={onLongPress ? () => onLongPress(i.task.id) : undefined}
            />
          ))
        )}
      </div>
    </div>
  )
}
