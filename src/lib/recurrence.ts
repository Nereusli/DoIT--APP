import { Task, Completion, TaskDraft } from '../types'

export interface ScheduledItem {
  task: Task
  /** 这条任务今天的状态 */
  done: boolean
  completion?: Completion
}

/** 判断任务在指定的某一天是否需要做 */
export function occursOn(task: Task, date: string): boolean {
  if (task.archived) return false
  switch (task.schedule) {
    case 'daily':
      return true
    case 'weekly':
      return (task.weekdays ?? []).includes(weekdayOfStr(date))
    case 'interval': {
      const n = task.interval_days ?? 0
      if (n <= 0 || !task.anchor_date) return false
      const diff = daysBetweenStr(task.anchor_date, date)
      return diff >= 0 && diff % n === 0
    }
    case 'once':
      return task.due_date === date
    case 'someday':
      return false
    default:
      return false
  }
}

function weekdayOfStr(s: string): number {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d).getDay()
}

function daysBetweenStr(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  const ms = new Date(by, bm - 1, bd).getTime() - new Date(ay, am - 1, ad).getTime()
  return Math.round(ms / 86400000)
}

export type Urgency = 'overdue' | 'urgent' | 'normal'

/**
 * 紧急度：
 * 1. 一次性任务过了日期还没做 → 逾期（最优先）
 * 2. 手动标记为紧急 → 紧急
 * 3. 设了提醒时间且已经过了 → 视为逾期
 */
export function urgencyOf(task: Task, date: string, now = new Date()): Urgency {
  if (task.schedule === 'once' && task.due_date && task.due_date < date) return 'overdue'
  if (task.priority === 'urgent') return 'urgent'
  if (task.due_time && occursOn(task, date)) {
    const [h, m] = task.due_time.split(':').map(Number)
    const limit = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h || 0, m || 0, 0, 0)
    if (now.getTime() > limit.getTime()) return 'overdue'
  }
  return 'normal'
}

export function scheduleLabel(task: Task): string {
  switch (task.schedule) {
    case 'daily':
      return '每天'
    case 'weekly': {
      const list = (task.weekdays ?? []).slice().sort((a, b) => (a === 0 ? 7 : a) - (b === 0 ? 7 : b))
      if (list.length === 0) return '每周'
      if (list.length === 7) return '每天'
      return `每周${list.map((w) => ['日', '一', '二', '三', '四', '五', '六'][w]).join('、')}`
    }
    case 'interval':
      return task.interval_days === 1 ? '每天' : `每 ${task.interval_days ?? 1} 天`
    case 'once':
      return task.due_date ? task.due_date.slice(5).replace('-', '/') : '一次性'
    case 'someday':
      return '长期'
    default:
      return ''
  }
}

/** 今天的待办清单：逾期挂着的一次性任务 + 今天该做的循环任务 */
export function pickToday(tasks: Task[], completions: Completion[], today: string) {
  const doneMap = new Map<number, Completion>()
  for (const c of completions) {
    if (c.date === today) doneMap.set(c.task_id, c)
  }

  const items: ScheduledItem[] = []
  for (const task of tasks) {
    if (task.archived) continue
    const done = doneMap.get(task.id)
    if (done) {
      items.push({ task, done: true, completion: done })
      continue
    }
    const dueToday = occursOn(task, today)
    // 过期没做的一次性任务继续挂在今天，标红提醒；
    // 但只要在截止日当天或之后完成过一次，就算彻底结清，第二天不再反复出现
    const overdueOnce =
      task.schedule === 'once' &&
      !!task.due_date &&
      task.due_date < today &&
      !completions.some((c) => c.task_id === task.id && c.date >= task.due_date!)
    if (dueToday || overdueOnce) items.push({ task, done: false })
  }

  const rank = (i: ScheduledItem) => {
    if (i.done) return 3
    const u = urgencyOf(i.task, today)
    return u === 'overdue' ? 0 : u === 'urgent' ? 1 : 2
  }
  items.sort((a, b) => {
    const r = rank(a) - rank(b)
    if (r !== 0) return r
    const ta = a.task.due_time ?? '99:99'
    const tb = b.task.due_time ?? '99:99'
    if (ta !== tb) return ta < tb ? -1 : 1
    return a.task.sort_order - b.task.sort_order || a.task.id - b.task.id
  })
  return items
}

/** 任务在历史记录里累计完成次数（长期任务看这个） */
export function countOf(completions: Completion[], taskId: number): number {
  let n = 0
  for (const c of completions) if (c.task_id === taskId) n += 1
  return n
}

export function draftFromTask(task: Task): TaskDraft {
  return {
    title: task.title,
    note: task.note ?? '',
    schedule: task.schedule,
    weekdays: task.weekdays ?? [],
    interval_days: task.interval_days ?? 2,
    anchor_date: task.anchor_date ?? '',
    due_date: task.due_date ?? '',
    start_time: task.start_time ?? '',
    due_time: task.due_time ?? '',
    priority: task.priority,
    alarm_sync: task.alarm_sync ?? false,
    project_id: task.project_id ?? null,
  }
}

/** 某个项目下的子任务，按日期排序 */
export function tasksOfProject(tasks: Task[], projectId: number): Task[] {
  return tasks
    .filter((t) => t.project_id === projectId && !t.archived)
    .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? '') || a.sort_order - b.sort_order)
}
