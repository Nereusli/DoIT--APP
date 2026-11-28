import { useEffect, useState } from 'react'
import { TaskDraft, Schedule, Project } from '../types'
import { WEEK_ORDER } from '../lib/date'
import { colorOf } from '../lib/colors'

interface Props {
  mode: 'create' | 'edit'
  initial: TaskDraft
  projects: Project[]
  onSave: (draft: TaskDraft) => Promise<void>
  onDelete?: () => Promise<void>
  onClose: () => void
}

const SCHEDULE_OPTIONS: { key: Schedule; label: string }[] = [
  { key: 'once', label: '一次性' },
  { key: 'daily', label: '每天' },
  { key: 'interval', label: '每 N 天' },
  { key: 'weekly', label: '每周几' },
  { key: 'someday', label: '长期目标' },
]

const WEEK_TEXT = ['日', '一', '二', '三', '四', '五', '六']

export default function TaskEditor({ mode, initial, projects, onSave, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState<TaskDraft>(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setDraft(initial)
  }, [initial])

  const patch = (p: Partial<TaskDraft>) => setDraft((d) => ({ ...d, ...p }))

  const toggleWeekday = (w: number) => {
    const has = draft.weekdays.includes(w)
    patch({
      weekdays: has ? draft.weekdays.filter((x) => x !== w) : [...draft.weekdays, w].sort(),
    })
  }

  const submit = async () => {
    if (saving) return
    if (!draft.title.trim()) {
      setError('先写个任务名吧')
      return
    }
    if (draft.schedule === 'once' && !draft.due_date) {
      setError('一次性任务需要选个日期')
      return
    }
    if (draft.schedule === 'weekly' && draft.weekdays.length === 0) {
      setError('选一下每周哪几天做')
      return
    }
    setError('')
    setSaving(true)
    try {
      await onSave(draft)
    } catch (e) {
      setError((e as Error)?.message ?? '保存失败')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="sheet">
      <div className="sheet__mask" onClick={onClose} />
      <div className="sheet__panel">
        {/* 表头吸顶：任何时候都能直接点保存，不用翻到底 */}
        <div className="sheet__head sheet__head--sticky">
          <button className="sheet__close" onClick={onClose}>
            取消
          </button>
          <div className="sheet__title">{mode === 'create' ? '新建任务' : '编辑任务'}</div>
          <button className="sheet__save" onClick={submit} disabled={saving}>
            {saving ? '保存中' : '保存'}
          </button>
        </div>

        <div className="field">
          <input
            className="input input--title"
            placeholder="要做什么？"
            value={draft.title}
            onChange={(e) => patch({ title: e.target.value })}
            autoFocus={mode === 'create'}
          />
        </div>

        {projects.length > 0 ? (
          <div className="field">
            <div className="field__label">属于哪个项目（可选）</div>
            <div className="chips">
              <button
                className={draft.project_id === null ? 'chip chip--active' : 'chip'}
                onClick={() => patch({ project_id: null })}
              >
                独立任务
              </button>
              {projects.map((p) => {
                const c = colorOf(p.color)
                const active = draft.project_id === p.id
                return (
                  <button
                    key={p.id}
                    className={active ? 'chip chip--active' : 'chip'}
                    onClick={() => patch({ project_id: p.id })}
                  >
                    <span className="chip__dot" style={{ background: c.main }} />
                    {p.title}
                  </button>
                )
              })}
            </div>
            {draft.project_id !== null ? (
              <div className="hint">这是项目的子任务，日期决定它出现在哪一天</div>
            ) : null}
          </div>
        ) : null}

        <div className="field">
          <div className="field__label">重复方式</div>
          <div className="chips">
            {SCHEDULE_OPTIONS.map((o) => (
              <button
                key={o.key}
                className={draft.schedule === o.key ? 'chip chip--active' : 'chip'}
                onClick={() => patch({ schedule: o.key })}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        {draft.schedule === 'once' ? (
          <div className="field">
            <div className="field__label">哪一天</div>
            <input
              className="input"
              type="date"
              value={draft.due_date}
              onChange={(e) => patch({ due_date: e.target.value })}
            />
          </div>
        ) : null}

        {draft.schedule === 'interval' ? (
          <div className="field">
            <div className="field__label">每隔几天</div>
            <div className="row-2">
              <input
                className="input"
                type="number"
                min={1}
                max={365}
                value={draft.interval_days}
                onChange={(e) => patch({ interval_days: Number(e.target.value) })}
              />
              <input
                className="input"
                type="date"
                value={draft.anchor_date}
                onChange={(e) => patch({ anchor_date: e.target.value })}
              />
            </div>
            <div className="hint">从右边这个日期开始算，每 N 天出现一次</div>
          </div>
        ) : null}

        {draft.schedule === 'weekly' ? (
          <div className="field">
            <div className="field__label">每周哪几天</div>
            <div className="chips">
              {WEEK_ORDER.map((w) => (
                <button
                  key={w}
                  className={
                    draft.weekdays.includes(w) ? 'chip chip--week chip--active' : 'chip chip--week'
                  }
                  onClick={() => toggleWeekday(w)}
                >
                  {WEEK_TEXT[w]}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {draft.schedule !== 'someday' ? (
          <>
            <div className="field">
              <div className="field__label">时间安排（可选）</div>
              <div className="row-2">
                <label className="time-field">
                  <span className="time-field__cap">开始</span>
                  <input
                    className="input"
                    type="time"
                    value={draft.start_time}
                    onChange={(e) => patch({ start_time: e.target.value })}
                  />
                </label>
                <label className="time-field">
                  <span className="time-field__cap">提醒</span>
                  <input
                    className="input"
                    type="time"
                    value={draft.due_time}
                    onChange={(e) => patch({ due_time: e.target.value })}
                  />
                </label>
              </div>
              <div className="hint">填了开始时间，计划页会把它排进当天的时间轴；提醒时间到点会推送通知</div>
            </div>

            {draft.due_time ? (
              <div className="field">
                <button className="switch-row" onClick={() => patch({ alarm_sync: !draft.alarm_sync })}>
                  <span className="switch-row__label">同时写入系统闹钟</span>
                  <span className={draft.alarm_sync ? 'switch switch--on' : 'switch'}>
                    <span className="switch__dot" />
                  </span>
                </button>
                <div className="hint">
                  在系统时钟 App 里建一个真实闹钟（App 被杀也能响）；每周任务按周几循环，一次性任务仅限当天。闹钟需在时钟 App 里手动删除。
                </div>
              </div>
            ) : null}
          </>
        ) : null}

        <div className="field">
          <button
            className="switch-row"
            onClick={() =>
              patch({ priority: draft.priority === 'urgent' ? 'normal' : 'urgent' })
            }
          >
            <span className="switch-row__label">标记为紧急任务</span>
            <span className={draft.priority === 'urgent' ? 'switch switch--on' : 'switch'}>
              <span className="switch__dot" />
            </span>
          </button>
          <div className="hint">紧急任务会红色置顶，提醒你今天必须完成</div>
        </div>

        <div className="field">
          <div className="field__label">备注（可选）</div>
          <textarea
            className="textarea"
            placeholder="补充说明、链接、注意事项…"
            value={draft.note}
            onChange={(e) => patch({ note: e.target.value })}
          />
        </div>

        <div className="auth__error">{error}</div>

        <button className="btn btn--primary btn--block" onClick={submit} disabled={saving}>
          {saving ? '保存中…' : '保存'}
        </button>

        {mode === 'edit' && onDelete ? (
          <button
            className="btn btn--danger btn--block"
            style={{ marginTop: 10 }}
            onClick={async () => {
              await onDelete()
            }}
          >
            删除这个任务
          </button>
        ) : null}
      </div>
    </div>
  )
}
