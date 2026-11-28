import { useMemo, useRef, useState } from 'react'
import { Completion } from '../types'
import { relativeLabel, timeLabel, daysBetween, todayStr, weekdayOf } from '../lib/date'
import { streamWeeklySummary } from '../lib/agent'

interface Props {
  completions: Completion[]
  onUndo: (c: Completion) => void
  displayName?: string
}

type SummaryState =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'done'; text: string; source: 'ai' | 'local' }

export default function HistoryView({ completions, onUndo, displayName }: Props) {
  const today = todayStr()
  const [range, setRange] = useState<'week' | 'all'>('week')
  const [summary, setSummary] = useState<SummaryState>({ phase: 'idle' })
  const runningRef = useRef(false)

  const list = useMemo(() => {
    const filtered =
      range === 'week'
        ? completions.filter((c) => {
            const diff = daysBetween(c.date, today)
            return diff >= 0 && diff < 7
          })
        : completions
    const groups = new Map<string, Completion[]>()
    for (const c of filtered) {
      const arr = groups.get(c.date) ?? []
      arr.push(c)
      groups.set(c.date, arr)
    }
    return Array.from(groups.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1))
  }, [completions, range, today])

  const total = completions.length
  const weekCount = completions.filter((c) => daysBetween(c.date, today) >= 0 && daysBetween(c.date, today) < 7).length

  const runSummary = async () => {
    if (runningRef.current) return
    runningRef.current = true
    setSummary({ phase: 'loading' })
    let acc = ''
    try {
      const { text, source } = await streamWeeklySummary(
        completions,
        (delta) => {
          acc += delta
          setSummary({ phase: 'done', text: acc, source: 'ai' })
        },
        displayName,
      )
      setSummary({ phase: 'done', text: acc || text || '这次没写出小结，再试一次吧。', source })
    } finally {
      runningRef.current = false
    }
  }

  return (
    <>
      {/* 周小结：轻量 agent 生成 */}
      <div className="section" style={{ marginTop: 8 }}>
        <div className="summary-card">
          <div className="summary-card__head">
            <span className="summary-card__avatar">Do</span>
            <div className="summary-card__intro">
              <div className="summary-card__name">小Do · 本周小结助手</div>
              <div className="summary-card__sub">
                {weekCount > 0 ? `这周已完成 ${weekCount} 件，让小Do替你复盘一下` : '完成几件事之后，小Do来给你写小结'}
              </div>
            </div>
          </div>

          {'text' in summary ? (
            <div className="summary-card__body">
              {summary.text}
              {runningRef.current ? <span className="summary-card__cursor" /> : null}
            </div>
          ) : null}

          <button className="summary-card__btn" onClick={() => void runSummary()}>
            {summary.phase === 'idle' ? '✨ 生成我的周小结' : summary.phase === 'loading' ? '小Do思考中…' : '重新生成'}
          </button>
        </div>
      </div>

      <div className="section">
        <div className="chips">
          <button
            className={range === 'week' ? 'chip chip--active' : 'chip'}
            onClick={() => setRange('week')}
          >
            最近 7 天
          </button>
          <button
            className={range === 'all' ? 'chip chip--active' : 'chip'}
            onClick={() => setRange('all')}
          >
            全部记录
          </button>
        </div>
        <div className="hint">一共完成 {total} 件</div>
      </div>

      {list.length === 0 ? (
        <div className="empty">
          <div className="empty__title">这里还空着</div>
          <div>完成的任务会自动收进这里</div>
        </div>
      ) : (
        list.map(([date, items]) => (
          <div className="section" key={date}>
            <div className="section__head">
              <span className="section__title">
                {relativeLabel(date, today)} · {date.slice(5).replace('-', '/')}
              </span>
              <span className="section__count">周{'日一二三四五六'[weekdayOf(date)]}</span>
              <span className="section__spacer" />
              <span className="section__count">{items.length} 件</span>
            </div>
            {items.map((c) => (
              <div className="task task--done" key={c.id}>
                <div className="task__check task__check--done">✓</div>
                <div className="task__body">
                  <div className="task__title task__title--done">{c.title}</div>
                  <div className="task__meta">
                    <span className="tag">{timeLabel(c.done_at)} 完成</span>
                  </div>
                </div>
                <button className="task__action" onClick={() => onUndo(c)}>
                  撤销
                </button>
              </div>
            ))}
          </div>
        ))
      )}
    </>
  )
}
