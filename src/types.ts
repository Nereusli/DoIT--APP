/** 任务类型：一次性 / 每天 / 每 N 天 / 每周指定几天 / 长期目标 */
export type Schedule = 'once' | 'daily' | 'interval' | 'weekly' | 'someday'

/** 紧急度 */
export type Priority = 'normal' | 'urgent'

/** 项目配色，存字符串，前端查表拿具体色值 */
export type ProjectColor = 'indigo' | 'rose' | 'amber' | 'teal' | 'violet' | 'slate'

export interface Task {
  id: number
  title: string
  note: string | null
  schedule: Schedule
  /** 每周任务用：0=周日 1=周一 ... 6=周六 */
  weekdays: number[] | null
  /** 每 N 天循环的间隔 */
  interval_days: number | null
  /** 每 N 天循环的起始日 YYYY-MM-DD */
  anchor_date: string | null
  /** 一次性任务的日期 YYYY-MM-DD */
  due_date: string | null
  /** 开始时间 HH:mm（可选），有时间就可以排进时间轴 */
  start_time: string | null
  /** 提醒时间 HH:mm（可选） */
  due_time: string | null
  priority: Priority
  /** 提醒是否同步写入系统时钟的闹钟（防杀后台的最强通道） */
  alarm_sync: boolean
  /** 属于哪个项目（总任务），null 表示独立任务 */
  project_id: number | null
  /** 长期任务是否已结束 */
  archived: boolean
  created_at: string
  sort_order: number
}

export interface Completion {
  id: number
  task_id: number
  /** 完成的是哪一天的任务 YYYY-MM-DD */
  date: string
  /** 完成时的任务标题快照，任务被删掉后历史仍可读 */
  title: string
  done_at: string
}

/** 项目 = 一个跨多天的总任务，下面挂着若干子任务 */
export interface Project {
  id: number
  title: string
  note: string | null
  color: ProjectColor
  /** 开始日期 YYYY-MM-DD */
  start_date: string
  /** 结束日期 YYYY-MM-DD */
  end_date: string
  archived: boolean
  created_at: string
}

/** 用户资料：昵称、头像、主题色 */
export interface Profile {
  owner_id: string
  display_name: string | null
  /** 压缩后的头像 data URL */
  avatar: string | null
  /** 主题色 key，见 lib/themes.ts */
  theme: string | null
}

/** 新建 / 编辑任务时用的草稿结构 */
export interface TaskDraft {
  title: string
  note: string
  schedule: Schedule
  weekdays: number[]
  interval_days: number
  anchor_date: string
  due_date: string
  start_time: string
  due_time: string
  priority: Priority
  alarm_sync: boolean
  project_id: number | null
}

/** 新建 / 编辑项目时用的草稿结构 */
export interface ProjectDraft {
  title: string
  note: string
  color: ProjectColor
  start_date: string
  end_date: string
}

/** 随手记：短想法、灵感、待整理的内容，带标签 */
export interface Note {
  id: number
  title: string
  content: string | null
  /** 标签支持 "父/子" 两级，例如 工作/会议 */
  tags: string[] | null
  pinned: boolean
  created_at: string
  updated_at: string
}

export interface NoteDraft {
  title: string
  content: string
  tags: string[]
  pinned: boolean
}

export type ViewKey = 'today' | 'plan' | 'project' | 'long' | 'notes' | 'history'
