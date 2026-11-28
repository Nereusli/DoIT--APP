import { useEffect, useState } from 'react'
import { NoteDraft } from '../types'

interface Props {
  mode: 'create' | 'edit'
  initial: NoteDraft
  /** 现有标签，方便点选复用 */
  knownTags: string[]
  onSave: (draft: NoteDraft) => Promise<void>
  onDelete?: () => Promise<void>
  onClose: () => void
}

export default function NoteEditor({ mode, initial, knownTags, onSave, onDelete, onClose }: Props) {
  const [draft, setDraft] = useState<NoteDraft>(initial)
  const [tagText, setTagText] = useState(initial.tags.join(' '))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setDraft(initial)
    setTagText(initial.tags.join(' '))
  }, [initial])

  const patch = (p: Partial<NoteDraft>) => setDraft((d) => ({ ...d, ...p }))

  const parseTags = (text: string) =>
    text
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean)

  const addTag = (t: string) => {
    const list = parseTags(tagText)
    if (list.includes(t)) return
    setTagText([...list, t].join(' '))
  }

  const submit = async () => {
    if (saving) return
    const tags = parseTags(tagText)
    if (!draft.title.trim() && !draft.content.trim()) {
      setError('随便写点什么吧')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave({
        ...draft,
        title: draft.title.trim() || draft.content.trim().slice(0, 18),
        tags,
      })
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
          <div className="sheet__title">{mode === 'create' ? '随手记' : '编辑笔记'}</div>
          <button className="sheet__save" onClick={submit} disabled={saving}>
            {saving ? '保存中' : '保存'}
          </button>
        </div>

        <div className="field">
          <input
            className="input input--title"
            placeholder="一句话标题（可留空）"
            value={draft.title}
            onChange={(e) => patch({ title: e.target.value })}
            autoFocus={mode === 'create'}
          />
        </div>

        <div className="field">
          <textarea
            className="textarea textarea--note"
            placeholder="想到什么就写什么…"
            value={draft.content}
            onChange={(e) => patch({ content: e.target.value })}
          />
        </div>

        <div className="field">
          <div className="field__label">标签（空格分隔，用 / 分两级，如 工作/会议）</div>
          <input
            className="input"
            placeholder="灵感  工作/会议  读书"
            value={tagText}
            onChange={(e) => setTagText(e.target.value)}
          />
          {knownTags.length > 0 ? (
            <div className="tagpick">
              {knownTags.slice(0, 14).map((t) => (
                <button key={t} className="tagpick__item" onClick={() => addTag(t)}>
                  #{t.split('/').join(' · ')}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <button
          className="switch-row"
          onClick={() => patch({ pinned: !draft.pinned })}
        >
          <span className="switch-row__label">置顶这条</span>
          <span className={draft.pinned ? 'switch switch--on' : 'switch'}>
            <span className="switch__dot" />
          </span>
        </button>

        <div className="auth__error">{error}</div>

        <button className="btn btn--primary btn--block" onClick={submit} disabled={saving}>
          {saving ? '保存中…' : '保存'}
        </button>

        {mode === 'edit' && onDelete ? (
          <button
            className="btn btn--danger btn--block"
            style={{ marginTop: 10 }}
            onClick={() => void onDelete()}
          >
            删除这条笔记
          </button>
        ) : null}
      </div>
    </div>
  )
}
