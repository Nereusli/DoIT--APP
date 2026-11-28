import { Task, Completion } from '../types'
import { occursOn, urgencyOf, scheduleLabel } from '../lib/recurrence'
import { weekdayOf, WEEK_SHORT_LABEL, parseDate } from '../lib/date'
import TaskRow from './TaskRow'

interface Props {
  weekDates: string[]
  tasks: Task[]
  completions: Completion[]
  selected: string
  today: string
  onSelect: (d: string) => void
  onToggle: (task: Task, date: string, completion?: Completion) => void
  onEdit: (task: Task) => void
}

export default function WeekView({
  weekDates,
  tasks,
  completions,
  selected,
  today,
  onSelect,
  onToggle,
  onEdit,
}: Props) {
  const doneOn = (taskId: number, date: string) =>
    completions.find((c) => c.task_id === taskId && c.date === date)

  const countFor = (date: string) =>
    tasks.filter((t) => !t.archived && occursOn(t, date)).length

  const dayItems = tasks.filter((t) => occursOn(t, selected))
  const doneCount = dayItems.filter((t) => doneOn(t.id, selected)).length

  const recurring = tasks.filter((t) => t.schedule === 'weekly' || t.schedule === 'interval')

  return (
    <>
      <div className="daystrip">
        {weekDates.map((d) => {
          const w = weekdayOf(d)
          const n = countFor(d)
          const isActive = d === selected
          const isToday = d === today
          return (
            <button
              key={d}
              className={[
                'daychip',
                isActive ? 'daychip--active' : '',
                isToday ? 'daychip--today' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSelect(d)}
            >
              <div className="daychip__w">{WEEK_SHORT_LABEL[(w + 6) % 7]}</div>
              <div className="daychip__d">{parseDate(d).getDate()}</div>
              <div className="daychip__n">{n > 0 ? n : ''}</div>
            </button>
          )
        })}
      </div>

      <div className="section" style={{ marginTop: 6 }}>
        <div className="section__head">
          <span className="section__title">
            {selected === today ? '今天' : `${parseDate(selected).getMonth() + 1}月${parseDate(selected).getDate()}日`}
            的安排
          </span>
          <span className="section__count">
            {doneCount}/{dayItems.length}
          </span>
        </div>

        {dayItems.length === 0 ? (
          <div className="empty">
            <div className="empty__title">这天没有固定任务</div>
            <div>只有循环任务会自动出现在这里</div>
          </div>
        ) : (
          dayItems.map((task) => {
            const completion = doneOn(task.id, selected)
            return (
              <TaskRow
                key={task.id}
                task={task}
                done={!!completion}
                doneAt={completion?.done_at}
                today={today}
                onToggle={() => onToggle(task, selected, completion)}
                onEdit={() => onEdit(task)}
              />
            )
          })
        )}
      </div>

      <div className="section">
        <div className="section__head">
          <span className="section__title">循环安排</span>
          <span className="section__count">{recurring.length}</span>
        </div>
        {recurring.length === 0 ? (
          <div className="empty">还没有每周或每几天的任务</div>
        ) : (
          recurring.map((task) => (
            <div className="task" key={task.id} onClick={() => onEdit(task)}>
              <div
                className="task__check"
                style={{ background: 'var(--accent-soft)', borderColor: 'transparent' }}
              />
              <div className="task__body">
                <div className="task__title">{task.title}</div>
                <div className="task__meta">
                  <span className="tag tag--accent">{scheduleLabel(task)}</span>
                  {task.due_time ? <span className="tag">{task.due_time}</span> : null}
                  {urgencyOf(task, today) === 'urgent' ? (
                    <span className="tag tag--urgent">紧急</span>
                  ) : null}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  )
}
