/** 日期工具：全部使用本地时区的 YYYY-MM-DD 字符串，避免 UTC 偏移导致跨天错乱 */

const pad = (n: number) => String(n).padStart(2, '0')

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayStr(): string {
  return toDateStr(new Date())
}

export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

export function addDays(s: string, n: number): string {
  const d = parseDate(s)
  d.setDate(d.getDate() + n)
  return toDateStr(d)
}

/** b - a 的天数差 */
export function daysBetween(a: string, b: string): number {
  const ms = parseDate(b).getTime() - parseDate(a).getTime()
  return Math.round(ms / 86400000)
}

/** 0=周日 1=周一 ... 6=周六 */
export function weekdayOf(s: string): number {
  return parseDate(s).getDay()
}

const WEEK_LABEL = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const WEEK_SHORT = ['一', '二', '三', '四', '五', '六', '日']

export function weekLabel(w: number): string {
  return WEEK_LABEL[w] ?? ''
}

/** 每周任务选择器里用的顺序：周一在前 */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]
export const WEEK_SHORT_LABEL = WEEK_SHORT

export function mdLabel(s: string): string {
  const d = parseDate(s)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

export function fullLabel(s: string): string {
  return `${mdLabel(s)} ${weekLabel(weekdayOf(s))}`
}

/** 今天 / 昨天 / 10月28日 这种友好标签 */
export function relativeLabel(s: string, today = todayStr()): string {
  const diff = daysBetween(s, today)
  if (diff === 0) return '今天'
  if (diff === 1) return '昨天'
  if (diff === 2) return '前天'
  if (diff === -1) return '明天'
  return fullLabel(s)
}

/** 本周的 7 天（周一开始），返回日期字符串数组 */
export function currentWeek(today = todayStr()): string[] {
  const w = weekdayOf(today)
  const offsetToMonday = w === 0 ? -6 : 1 - w
  const monday = addDays(today, offsetToMonday)
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

export function nowHHmm(): string {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function timeLabel(iso: string): string {
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
