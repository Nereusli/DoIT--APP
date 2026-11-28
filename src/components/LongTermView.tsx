import { Task, Completion } from '../types'
import { daysBetween, todayStr, timeLabel } from '../lib/date'
import { useLongPress } from '../lib/longpress'

interface Props {
  tasks: Task[]
  completions: Completion[]
  onCheckin: (task: Task) => void
  onEdit: (task: Task) => void
  /** 批量管理模式 */
  selectMode?: boolean
  selectedIds?: number[]
  onLongPress?: (taskId: number) => void
  onSelectToggle?: (taskId: number) => void
}

function LongCard({
  task,
  mine,
  today,
  selectMode,
  selected,
  onCheckin,
  onEdit,
  onLongPress,
  onSelectToggle,
}: {
  task: Task
  mine: Completion[]
  today: string
  selectMode?: boolean
  selected: boolean
  onCheckin: (task: Task) => void
  onEdit: (task: Task) => void
  onLongPress?: (taskId: number) => void
  onSelectToggle?: (taskId: number) => void
}) {
  const total = mine.length
  const last = mine[0]
  const doneToday = mine.some((c) => c.date === today)
  const thisWeek = mine.filter((c) => daysBetween(c.date, today) < 7).length

  const press = useLongPress(
    selectMode ? undefined : onLongPress ? () => onLongPress(task.id) : undefined,
    () => {
      if (selectMode && onSelectToggle) onSelectToggle(task.id)
      else if (!selectMode && !doneToday) onCheckin(task)
    },
  )

  return (
    <div
      className={['longcard', selectMode ? 'longcard--pick' : '', selected ? 'task--selected' : '']
        .filter(Boolean)
        .join(' ')}
      {...(selectMode || onLongPress ? press : {})}
    >
      {selectMode ? (
        <span className={selected ? 'task__pick task__pick--on' : 'task__pick'}>✓</span>
      ) : null}

      <div className="longcard__top">
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="longcard__title">{task.title}</div>
          <div className="longcard__stat">
            累计 {total} 次 · 本周 {thisWeek} 次
            {last ? ` · 上次 ${last.date.slice(5).replace('-', '/')} ${timeLabel(last.done_at)}` : ''}
          </div>
          {task.note ? <div className="task__note">{task.note}</div> : null}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="longcard__num">{total}</div>
          <div style={{ fontSize: 11, color: 'var(--text-3)' }}>次</div>
        </div>
      </div>

      {!selectMode ? (
        <div className="longcard__actions">
          <button
            className={doneToday ? 'btn' : 'btn btn--primary'}
            onClick={(e) => {
              e.stopPropagation()
              onCheckin(task)
            }}
            disabled={doneToday}
            style={{ flex: 1 }}
          >
            {doneToday ? '今天已打卡' : '打卡 +1'}
          </button>
          <button
            className="btn"
            onClick={(e) => {
              e.stopPropagation()
              onEdit(task)
            }}
          >
            设置
          </button>
        </div>
      ) : null}
    </div>
  )
}

export default function LongTermView({
  tasks,
  completions,
  onCheckin,
  onEdit,
  selectMode,
  selectedIds,
  onLongPress,
  onSelectToggle,
}: Props) {
  const today = todayStr()

  if (tasks.length === 0) {
    return (
      <div className="empty">
        <div className="empty__title">还没有长期目标</div>
        <div>比如「读完 30 本书」「练吉他 100 次」，做到了就来打卡</div>
      </div>
    )
  }

  return (
    <>
      {tasks.map((task) => (
        <LongCard
          key={task.id}
          task={task}
          mine={completions.filter((c) => c.task_id === task.id)}
          today={today}
          selectMode={selectMode}
          selected={(selectedIds ?? []).includes(task.id)}
          onCheckin={onCheckin}
          onEdit={onEdit}
          onLongPress={onLongPress}
          onSelectToggle={onSelectToggle}
        />
      ))}
    </>
  )
}
