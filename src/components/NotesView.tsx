import { useMemo, useState } from 'react'
import { Note } from '../types'
import { relativeLabel, todayStr } from '../lib/date'
import { useLongPress } from '../lib/longpress'

interface Props {
  notes: Note[]
  onOpen: (note: Note) => void
  onCreate: () => void
  /** 批量管理模式 */
  selectMode?: boolean
  selectedIds?: number[]
  onLongPress?: (noteId: number) => void
  onSelectToggle?: (noteId: number) => void
}

/** 标签支持 "父/子"，这里拆成两级 */
export function tagTree(notes: Note[]) {
  const map = new Map<string, Set<string>>()
  for (const n of notes) {
    for (const t of n.tags ?? []) {
      const [parent, child] = t.split('/')
      if (!map.has(parent)) map.set(parent, new Set())
      if (child) map.get(parent)!.add(child)
    }
  }
  return Array.from(map.entries())
    .map(([parent, children]) => ({ parent, children: Array.from(children).sort() }))
    .sort((a, b) => b.children.length - a.children.length || a.parent.localeCompare(b.parent))
}

function NoteCard({
  note,
  selectMode,
  selected,
  onOpen,
  onLongPress,
  onSelectToggle,
}: {
  note: Note
  selectMode?: boolean
  selected: boolean
  onOpen: (note: Note) => void
  onLongPress?: (noteId: number) => void
  onSelectToggle?: (noteId: number) => void
}) {
  const press = useLongPress(
    selectMode ? undefined : onLongPress ? () => onLongPress(note.id) : undefined,
    () => {
      if (selectMode && onSelectToggle) onSelectToggle(note.id)
      else onOpen(note)
    },
  )

  return (
    <button
      className={['note', selectMode ? 'note--pick' : '', selected ? 'task--selected' : '']
        .filter(Boolean)
        .join(' ')}
      {...(selectMode || onLongPress ? press : {})}
    >
      {selectMode ? (
        <span className={selected ? 'task__pick task__pick--on' : 'task__pick'}>✓</span>
      ) : null}
      <div className="note__pin">{note.pinned ? '★' : ''}</div>
      <div className="note__title">{note.title || '无标题'}</div>
      {note.content ? <div className="note__snippet">{note.content}</div> : null}
      <div className="note__foot">
        <div className="note__tags">
          {(note.tags ?? []).slice(0, 3).map((t) => (
            <span className="note__tag" key={t}>
              {t.split('/').join(' · ')}
            </span>
          ))}
        </div>
        <span className="note__time">{relativeLabel(note.updated_at.slice(0, 10), todayStr())}</span>
      </div>
    </button>
  )
}

export default function NotesView({
  notes,
  onOpen,
  onCreate,
  selectMode,
  selectedIds,
  onLongPress,
  onSelectToggle,
}: Props) {
  const [query, setQuery] = useState('')
  const [activeTag, setActiveTag] = useState<string | null>(null)

  const tree = useMemo(() => tagTree(notes), [notes])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return notes.filter((n) => {
      if (activeTag) {
        const hit = (n.tags ?? []).some((t) => t === activeTag || t.startsWith(`${activeTag}/`))
        if (!hit) return false
      }
      if (!q) return true
      return n.title.toLowerCase().includes(q) || (n.content ?? '').toLowerCase().includes(q)
    })
  }, [notes, query, activeTag])

  const pinned = filtered.filter((n) => n.pinned)
  const rest = filtered.filter((n) => !n.pinned)

  const card = (n: Note) => (
    <NoteCard
      key={n.id}
      note={n}
      selectMode={selectMode}
      selected={(selectedIds ?? []).includes(n.id)}
      onOpen={onOpen}
      onLongPress={onLongPress}
      onSelectToggle={onSelectToggle}
    />
  )

  return (
    <div className="notes">
      <div className="notes__search">
        <input
          className="input input--search"
          placeholder="搜索随手记…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {tree.length > 0 ? (
        <div className="notes__tags">
          <button
            className={activeTag === null ? 'chip chip--active' : 'chip'}
            onClick={() => setActiveTag(null)}
          >
            全部
          </button>
          {tree.map((t) => (
            <div className="taggroup" key={t.parent}>
              <button
                className={activeTag === t.parent ? 'chip chip--active' : 'chip'}
                onClick={() => setActiveTag(activeTag === t.parent ? null : t.parent)}
              >
                {t.parent}
              </button>
              {t.children.map((c) => {
                const key = `${t.parent}/${c}`
                return (
                  <button
                    key={key}
                    className={activeTag === key ? 'chip chip--sub chip--active' : 'chip chip--sub'}
                    onClick={() => setActiveTag(activeTag === key ? null : key)}
                  >
                    {c}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <div className="empty">
          <div className="empty__title">还没有随手记</div>
          <div>点右下角 + ，选「随手记」记下一闪而过的想法</div>
        </div>
      ) : (
        <>
          {pinned.length > 0 ? (
            <>
              <div className="notes__sub">置顶</div>
              <div className="notes__grid">{pinned.map(card)}</div>
            </>
          ) : null}
          {rest.length > 0 ? (
            <>
              {pinned.length > 0 ? <div className="notes__sub">全部</div> : null}
              <div className="notes__grid">{rest.map(card)}</div>
            </>
          ) : null}
        </>
      )}

      {selectMode ? null : <button className="notes__new" onClick={onCreate}>+ 写一条</button>}
    </div>
  )
}
