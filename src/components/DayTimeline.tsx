import { Task } from '../types'

export interface TimelineItem {
  task: Task
  done: boolean
}

interface Props {
  items: TimelineItem[]
  onEdit: (task: Task) => void
}

const PERIODS = [
  { key: 'am', label: '上午', range: '00 — 12', from: 0, to: 12 },
  { key: 'noon', label: '中午', range: '12 — 14', from: 12, to: 14 },
  { key: 'pm', label: '下午', range: '14 — 18', from: 14, to: 18 },
  { key: 'eve', label: '晚上', range: '18 — 24', from: 18, to: 25 },
]

const hourOf = (t: string) => Number(t.split(':')[0])

/** 按开始时间把任务排进一天的四个时段；没填时间的单独归到「未排时间」 */
export default function DayTimeline({ items, onEdit }: Props) {
  const timed = items.filter((i) => i.task.start_time)
  const untimed = items.filter((i) => !i.task.start_time)

  const groups = PERIODS.map((p) => ({
    ...p,
    list: timed
      .filter((i) => {
        const h = hourOf(i.task.start_time as string)
        return h >= p.from && h < p.to
      })
      .sort((a, b) => (a.task.start_time! < b.task.start_time! ? -1 : 1)),
  }))

  return (
    <div className="timeline">
      {groups.map((g) => (
        <div className="tlrow" key={g.key}>
          <div className="tlrow__rail">
            <span className="tlrow__label">{g.label}</span>
            <span className="tlrow__range">{g.range}</span>
          </div>
          <div className="tlrow__body">
            {g.list.length === 0 ? (
              <span className="tlrow__empty" />
            ) : (
              g.list.map((i) => (
                <button
                  key={i.task.id}
                  className={[
                    'tlchip',
                    i.done ? 'tlchip--done' : '',
                    i.task.priority === 'urgent' && !i.done ? 'tlchip--urgent' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => onEdit(i.task)}
                >
                  <span className="tlchip__time">{i.task.start_time}</span>
                  <span className="tlchip__title">{i.task.title}</span>
                </button>
              ))
            )}
          </div>
        </div>
      ))}

      {untimed.length > 0 ? (
        <div className="tlrow tlrow--untimed">
          <div className="tlrow__rail">
            <span className="tlrow__label">未排</span>
            <span className="tlrow__range">无时间</span>
          </div>
          <div className="tlrow__body">
            {untimed.map((i) => (
              <button
                key={i.task.id}
                className={i.done ? 'tlchip tlchip--done' : 'tlchip'}
                onClick={() => onEdit(i.task)}
              >
                <span className="tlchip__title">{i.task.title}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
