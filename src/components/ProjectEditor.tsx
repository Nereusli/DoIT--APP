import { useEffect, useState } from 'react'
import { ProjectDraft, Project, ProjectColor } from '../types'
import { PROJECT_COLORS } from '../lib/colors'
import { addDays, daysBetween, mdLabel } from '../lib/date'

interface Props {
  mode: 'create' | 'edit'
  initial: ProjectDraft
  onSave: (draft: ProjectDraft) => Promise<void>
  onDelete?: () => Promise<void>
  onClose: () => void
}

const PRESETS = [
  { label: '1 周', days: 7 },
  { label: '2 周', days: 14 },
  { label: '23 天', days: 23 },
  { label: '1 个月', days: 30 },
  { label: '2 个月', days: 60 },
  { label: '3 个月', days: 90 },
]

export default function ProjectEditor({ mode, initial, onSave, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState<ProjectDraft>(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setDraft(initial)
  }, [initial])

  const patch = (p: Partial<ProjectDraft>) => setDraft((d) => ({ ...d, ...p }))

  const spanDays = draft.start_date && draft.end_date ? daysBetween(draft.start_date, draft.end_date) + 1 : 0

  const submit = async () => {
    if (saving) return
    if (!draft.title.trim()) {
      setError('给项目起个名字吧')
      return
    }
    if (!draft.start_date || !draft.end_date) {
      setError('需要选开始和结束日期')
      return
    }
    if (draft.end_date < draft.start_date) {
      setError('结束日期不能早于开始日期')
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
        <div className="sheet__head sheet__head--sticky">
          <button className="sheet__close" onClick={onClose}>
            取消
          </button>
          <div className="sheet__title">{mode === 'create' ? '新建项目' : '编辑项目'}</div>
          <button className="sheet__save" onClick={submit} disabled={saving}>
            {saving ? '保存中' : '保存'}
          </button>
        </div>

        <div className="field">
          <input
            className="input input--title"
            placeholder="这个项目叫什么？比如「论文写作」"
            value={draft.title}
            onChange={(e) => patch({ title: e.target.value })}
            autoFocus={mode === 'create'}
          />
        </div>

        <div className="field">
          <div className="field__label">起止日期</div>
          <div className="row-2">
            <input
              className="input"
              type="date"
              value={draft.start_date}
              onChange={(e) => patch({ start_date: e.target.value })}
            />
            <input
              className="input"
              type="date"
              value={draft.end_date}
              onChange={(e) => patch({ end_date: e.target.value })}
            />
          </div>
          {spanDays > 0 ? (
            <div className="hint">
              共 {spanDays} 天，{mdLabel(draft.start_date)} → {mdLabel(draft.end_date)}
            </div>
          ) : null}
        </div>

        <div className="field">
          <div className="field__label">快捷时长（从开始日算起）</div>
          <div className="chips">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                className="chip"
                onClick={() => patch({ end_date: addDays(draft.start_date, p.days - 1) })}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <div className="field__label">颜色</div>
          <div className="color-row">
            {PROJECT_COLORS.map((c) => (
              <button
                key={c.key}
                className={draft.color === c.key ? 'color-dot color-dot--active' : 'color-dot'}
                style={{ background: c.main }}
                onClick={() => patch({ color: c.key as ProjectColor })}
                aria-label={c.label}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <div className="field__label">说明（可选）</div>
          <textarea
            className="textarea"
            placeholder="这个项目要达成什么？"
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
            删除这个项目（子任务会变成独立任务）
          </button>
        ) : null}
      </div>
    </div>
  )
}
