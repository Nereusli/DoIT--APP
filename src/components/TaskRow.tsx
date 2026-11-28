import { useRef } from 'react'
import { Task } from '../types'
import { scheduleLabel, urgencyOf } from '../lib/recurrence'
import { timeLabel } from '../lib/date'

interface Props {
  task: Task
  done: boolean
  doneAt?: string
  today: string
  /** 属于某个项目时，显示项目名和色点 */
  projectName?: string
  projectColor?: string
  onToggle: () => void
  onEdit: () => void
  /** 批量管理模式 */
  selectMode?: boolean
  selected?: boolean
  onSelectToggle?: () => void
  /** 长按进入批量管理 */
  onLongPress?: () => void
}

const LONG_PRESS_MS = 480

export default function TaskRow({
  task,
  done,
  doneAt,
  today,
  projectName,
  projectColor,
  onToggle,
  onEdit,
  selectMode,
  selected,
  onSelectToggle,
  onLongPress,
}: Props) {
  const urgency = done ? 'normal' : urgencyOf(task, today)
  const timer = useRef<number | null>(null)
  const fired = useRef(false)

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }

  const startPress = () => {
    if (!onLongPress || selectMode) return
    fired.current = false
    timer.current = window.setTimeout(() => {
      fired.current = true
      onLongPress()
    }, LONG_PRESS_MS)
  }

  const endPress = () => {
    clearTimer()
    return fired.current
  }

  const cls = [
    'task',
    done ? 'task--done' : '',
    urgency === 'overdue' ? 'task--overdue' : '',
    urgency === 'urgent' ? 'task--urgent' : '',
    selectMode && selected ? 'task--selected' : '',
  ]
    .filter(Boolean)
    .join(' ')

  /** 批量模式：整行点击 = 选中/取消；平时：点正文进编辑 */
  const bodyClick = () => {
    if (selectMode) {
      onSelectToggle?.()
      return
    }
    onEdit()
  }

  return (
    <div
      className={cls}
      onContextMenu={(e) => {
        // 长按不该弹出系统菜单
        if (onLongPress) e.preventDefault()
      }}
    >
      {selectMode ? (
        <button
          className={selected ? 'task__pick task__pick--on' : 'task__pick'}
          onClick={onSelectToggle}
          aria-label={selected ? '取消选择' : '选择'}
        >
          {selected ? '✓' : ''}
        </button>
      ) : (
        <button
          className={[
            'task__check',
            done ? 'task__check--done' : '',
            urgency !== 'normal' && !done ? 'task__check--urgent' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={onToggle}
          aria-label={done ? '取消完成' : '标记完成'}
        >
          {done ? '✓' : ''}
        </button>
      )}

      <div
        className={selectMode ? 'task__body' : 'task__body task__body--press'}
        onClick={bodyClick}
        onPointerDown={startPress}
        onPointerUp={() => endPress()}
        onPointerLeave={clearTimer}
        onPointerCancel={clearTimer}
      >
        <div className={done ? 'task__title task__title--done' : 'task__title'}>{task.title}</div>
        {task.note ? <div className="task__note">{task.note}</div> : null}
        <div className="task__meta">
          {done ? (
            <span className="tag">{doneAt ? `${timeLabel(doneAt)} 完成` : '已完成'}</span>
          ) : (
            <>
              {urgency === 'overdue' ? (
                <span className="tag tag--overdue">
                  {task.schedule === 'once' && task.due_date && task.due_date < today
                    ? `逾期 ${task.due_date.slice(5).replace('-', '/')}`
                    : '已过时间'}
                </span>
              ) : null}
              {urgency === 'urgent' && task.priority === 'urgent' ? (
                <span className="tag tag--urgent">紧急</span>
              ) : null}
              {task.due_time ? <span className="tag tag--time">{task.due_time}</span> : null}
              <span className="tag">{scheduleLabel(task)}</span>
              {projectName ? (
                <span
                  className="tag tag--proj"
                  style={projectColor ? { color: projectColor, borderColor: projectColor } : undefined}
                >
                  {projectName}
                </span>
              ) : null}
            </>
          )}
        </div>
      </div>

      {selectMode ? null : (
        <button className="task__action" onClick={onEdit} aria-label="编辑">
          ···
        </button>
      )}
    </div>
  )
}
