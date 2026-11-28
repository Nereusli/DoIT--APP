import { useState } from 'react'
import { ScheduledItem, urgencyOf } from '../lib/recurrence'
import { Project } from '../types'
import { colorOf } from '../lib/colors'
import TaskRow from './TaskRow'

interface Props {
  items: ScheduledItem[]
  projects: Project[]
  today: string
  onToggle: (item: ScheduledItem) => void
  onEdit: (item: ScheduledItem) => void
  /** 批量管理模式 */
  selectMode?: boolean
  selectedIds?: number[]
  onLongPress?: (taskId: number) => void
  onSelectToggle?: (taskId: number) => void
}

export default function TodayView({
  items,
  projects,
  today,
  onToggle,
  onEdit,
  selectMode,
  selectedIds,
  onLongPress,
  onSelectToggle,
}: Props) {
  const [showDone, setShowDone] = useState(true)

  const projectOf = (id: number | null) => (id === null ? undefined : projects.find((p) => p.id === id))
  const selectedSet = new Set(selectedIds ?? [])

  const renderRow = (item: ScheduledItem, done: boolean, doneAt?: string) => {
    const p = projectOf(item.task.project_id)
    return (
      <TaskRow
        key={item.task.id}
        task={item.task}
        done={done}
        doneAt={doneAt}
        today={today}
        projectName={p?.title}
        projectColor={p ? colorOf(p.color).main : undefined}
        onToggle={() => onToggle(item)}
        onEdit={() => onEdit(item)}
        selectMode={selectMode}
        selected={selectedSet.has(item.task.id)}
        onSelectToggle={onSelectToggle ? () => onSelectToggle(item.task.id) : undefined}
        onLongPress={onLongPress ? () => onLongPress(item.task.id) : undefined}
      />
    )
  }

  const active = items.filter((i) => !i.done)
  const done = items.filter((i) => i.done)
  const urgent = active.filter((i) => urgencyOf(i.task, today) !== 'normal')
  const normal = active.filter((i) => urgencyOf(i.task, today) === 'normal')

  return (
    <>
      {urgent.length > 0 ? (
        <div className="section">
          <div className="section__head">
            <span className="section__title">紧急 / 逾期</span>
            <span className="section__count">{urgent.length}</span>
          </div>
          {urgent.map((item) => renderRow(item, false))}
        </div>
      ) : null}

      <div className="section">
        <div className="section__head">
          <span className="section__title">今天要做</span>
          <span className="section__count">{normal.length}</span>
        </div>
        {normal.length === 0 && urgent.length === 0 ? (
          <div className="empty">
            <div className="empty__title">今天没有安排</div>
            <div>点右下角 + 添加一件想做的事</div>
          </div>
        ) : (
          normal.map((item) => renderRow(item, false))
        )}
      </div>

      {done.length > 0 ? (
        <div className="section">
          <div className="section__head">
            <span className="section__title">已完成</span>
            <span className="section__count">{done.length}</span>
            <span className="section__spacer" />
            <button className="section__toggle" onClick={() => setShowDone((v) => !v)}>
              {showDone ? '收起' : '展开'}
            </button>
          </div>
          {showDone ? done.map((item) => renderRow(item, true, item.completion?.done_at)) : null}
        </div>
      ) : null}
    </>
  )
}
