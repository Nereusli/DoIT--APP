import { Completion } from '../types'
import { cloud } from './cloud'
import { addDays, currentWeek, daysBetween, todayStr, weekdayOf, weekLabel } from './date'

/**
 * DoIT 轻量小结助手：
 * 把最近 7 天的完成记录喂给云端免密钥大模型，流式吐出一段鼓励式周小结。
 * 大模型不可用时降级为本地规则总结，保证永远有内容可看。
 */

const MODEL = 'hunyuan-chat' // 非思考模型，出字快、消耗低，写小结足够

export interface WeekStats {
  /** 最近 7 天（含今天） */
  days: string[]
  /** 每天 { 日期, 完成条目 } */
  perDay: { date: string; titles: string[] }[]
  total: number
  /** 最常做的任务 Top3 */
  topTasks: { title: string; count: number }[]
  /** 连续有完成记录的天数（从今天往前数） */
  streak: number
}

export function buildWeekStats(completions: Completion[], today = todayStr()): WeekStats {
  const days: string[] = []
  for (let i = 6; i >= 0; i -= 1) days.push(addDays(today, -i))
  const daySet = new Set(days)

  const perDay = days.map((date) => ({ date, titles: [] as string[] }))
  const byDate = new Map(perDay.map((p) => [p.date, p]))

  const countMap = new Map<string, number>()
  let total = 0
  for (const c of completions) {
    if (!daySet.has(c.date)) continue
    byDate.get(c.date)?.titles.push(c.title)
    countMap.set(c.title, (countMap.get(c.title) ?? 0) + 1)
    total += 1
  }

  const topTasks = Array.from(countMap.entries())
    .map(([title, count]) => ({ title, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)

  // 连续打卡：今天没做也允许从昨天开始算（别打击人）
  const doneDates = new Set(completions.filter((c) => c.date <= today).map((c) => c.date))
  let streak = 0
  let cursor = doneDates.has(today) ? today : addDays(today, -1)
  while (doneDates.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  return { days, perDay, total, topTasks, streak }
}

function statsToPromptData(stats: WeekStats): string {
  const lines: string[] = []
  lines.push(`最近7天共完成 ${stats.total} 件事，连续坚持 ${stats.streak} 天。`)
  for (const p of stats.perDay) {
    if (p.titles.length === 0) continue
    lines.push(`${p.date.slice(5).replace('-', '/')}（${weekLabel(weekdayOf(p.date))}）：${p.titles.join('、')}`)
  }
  if (stats.topTasks.length > 0) {
    lines.push(`最高频：${stats.topTasks.map((t) => `${t.title}×${t.count}`).join('、')}`)
  }
  return lines.join('\n')
}

/** 本地降级总结：没有大模型也能夸人 */
export function localSummary(stats: WeekStats, displayName?: string): string {
  const name = displayName ? `${displayName}，` : ''
  if (stats.total === 0) {
    return `${name}这 7 天还没有完成记录。别急，先从一件 5 分钟的小事开始，完成后我来给你写第一份小结 💪`
  }
  const best = [...stats.perDay].sort((a, b) => b.titles.length - a.titles.length)[0]
  const parts: string[] = []
  parts.push(
    `${name}这周你一共完成了 ${stats.total} 件事${
      stats.streak >= 2 ? `，最长连续坚持 ${stats.streak} 天` : ''
    }，节奏保持得很不错 👏`,
  )
  if (best && best.titles.length > 0) {
    parts.push(
      `状态最好的一天是${weekLabel(weekdayOf(best.date))}（${best.date.slice(5).replace('-', '/')}），完成了 ${best.titles.length} 件事。`,
    )
  }
  if (stats.topTasks.length > 0) {
    parts.push(`最稳定的习惯是「${stats.topTasks[0].title}」，做了 ${stats.topTasks[0].count} 次，把它 keep 下去就是复利。`)
  }
  const emptyDays = stats.perDay.filter((p) => p.titles.length === 0).length
  if (emptyDays >= 3) {
    parts.push(`有 ${emptyDays} 天是空白的，下周试试给每天留一件"一定做得到"的小任务，让链条别断。`)
  }
  parts.push('把大事拆小、把小事做掉，你已经走在前面了。下周继续，DoIT 陪你 🚀')
  return parts.join('\n\n')
}

/**
 * 流式生成周小结。onDelta 每收到一段增量文本就回调一次。
 * 返回完整文本；模型调用失败时自动降级为本地总结（仍走 onDelta 模拟流式）。
 */
export async function streamWeeklySummary(
  completions: Completion[],
  onDelta: (text: string) => void,
  displayName?: string,
): Promise<{ text: string; source: 'ai' | 'local' }> {
  const stats = buildWeekStats(completions)
  try {
    const stream = await (cloud as any).llm.chat.completions.create({
      model: MODEL,
      stream: true,
      messages: [
        {
          role: 'system',
          content:
            '你是任务管理应用 DoIT 内置的小结助手"小Do"，语气温暖、真诚、略带俏皮，会真心实意地夸人。' +
            '根据用户最近 7 天的任务完成记录，写一段 120-200 字的中文周小结：' +
            '1) 总结这周完成了什么、坚持了什么（可从任务名推测是健康/学习/工作类）；' +
            '2) 具体地夸一夸细节；3) 给一条下周的小建议。' +
            '直接输出正文，不要标题、不要 markdown 符号、不要列表编号，用自然段落，最多两段。',
        },
        { role: 'user', content: `我的用户名：${displayName || '未设置'}\n\n完成记录：\n${statsToPromptData(stats)}` },
      ],
      temperature: 0.8,
      max_tokens: 600,
    })
    let full = ''
    for await (const chunk of stream) {
      const delta = chunk?.choices?.[0]?.delta?.content
      if (typeof delta === 'string' && delta) {
        full += delta
        onDelta(delta)
      }
    }
    if (full.trim()) return { text: full.trim(), source: 'ai' }
    throw new Error('empty response')
  } catch {
    // 降级：本地规则总结，模拟打字机效果
    const text = localSummary(stats, displayName)
    const step = Math.max(2, Math.round(text.length / 40))
    for (let i = 0; i < text.length; i += step) {
      onDelta(text.slice(i, i + step))
      await new Promise((r) => window.setTimeout(r, 24))
    }
    return { text, source: 'local' }
  }
}
