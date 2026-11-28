import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { Task } from '../types'
import { addDays, todayStr } from './date'
import { occursOn } from './recurrence'

/**
 * 到点提醒（v2.3 起不再依赖系统闹钟，也不主动跳设置页打扰用户）
 *
 * 原理：用 Capacitor 本地通知，schedule.at 走系统 AlarmManager ——
 * 通知是"系统替我们保管"的，App 进程被杀、后台清掉都会照常弹出+振动。
 * - Manifest 已声明 USE_EXACT_ALARM：Android 12+ 安装即静默授权精确闹钟，无需用户操作
 * - 万一系统拒绝精确闹钟，自动降级为非精确（可能晚几分钟，但一定会响）
 * - 渠道 importance=5 + vibration，弹横幅并振动
 * - 未来 14 天滚动排程；一次性任务直接排到截止日当天（不受窗口限制）
 * - App 每次回到前台都会重新排程（窗口自然滚动）
 */

const CHANNEL_ID = 'doit-reminder'
const DAYS_AHEAD = 14

export interface ScheduleResult {
  ok: boolean
  scheduled: number
  reason?: string
}

/** 通知 id 必须是 32 位整数，不能直接用 BIGINT 主键 */
function notifyId(taskId: number, offset: number): number {
  return Math.abs((taskId * 13 + offset * 7919) % 2147483000) + 1
}

/** 两个 YYYY-MM-DD 之间相差的天数（b - a） */
function dayDiff(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  return Math.round(
    (new Date(by, bm - 1, bd).getTime() - new Date(ay, am - 1, ad).getTime()) / 86400000,
  )
}

export async function ensureChannel(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: '任务提醒',
      description: '到点提醒你该做的事',
      importance: 5,
      visibility: 1,
      sound: 'default',
      vibration: true,
      lights: true,
    })
  } catch {
    // 渠道已存在或平台不支持，忽略
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false
  try {
    const current = await LocalNotifications.checkPermissions()
    if (current.display === 'granted') return true
    const asked = await LocalNotifications.requestPermissions()
    return asked.display === 'granted'
  } catch {
    return false
  }
}

/** 一次性诊断：把当前权限/渠道状态汇总出来，方便排障 */
export async function notificationDiagnostics(): Promise<string> {
  if (!Capacitor.isNativePlatform()) return '网页版没有系统通知能力，装 APK 才有'
  try {
    const perm = await LocalNotifications.checkPermissions()
    let exact = 'unknown'
    if (Capacitor.getPlatform() === 'android') {
      try {
        exact = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm
      } catch {
        exact = 'unknown'
      }
    }
    const pending = await LocalNotifications.getPending()
    return `通知权限：${perm.display}；精确闹钟：${exact}；已排提醒：${pending.notifications.length} 条`
  } catch (e) {
    return `诊断失败：${(e as Error)?.message ?? e}`
  }
}

/** 5 秒后的测试通知，用来验证系统是否真的会弹 */
export async function sendTestNotification(): Promise<ScheduleResult> {
  if (!Capacitor.isNativePlatform()) return { ok: false, scheduled: 0, reason: '网页版不支持' }
  await ensureChannel()
  const granted = await ensureNotificationPermission()
  if (!granted) return { ok: false, scheduled: 0, reason: '通知权限被拒绝' }
  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 999001,
          title: 'DoIT 测试提醒',
          body: '看到这条说明通知通道是通的 ✅',
          channelId: CHANNEL_ID,
          smallIcon: 'ic_stat_icon',
          schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true },
        },
      ],
    })
    return { ok: true, scheduled: 1 }
  } catch {
    // 精确闹钟被拒时降级重试
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 999001,
          title: 'DoIT 测试提醒',
          body: '看到这条说明通知通道是通的 ✅',
          channelId: CHANNEL_ID,
          smallIcon: 'ic_stat_icon',
          schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: false },
        },
      ],
    })
    return { ok: true, scheduled: 1 }
  }
}

/** 未来 14 天滚动排程：循环任务每天都能提醒；一次性任务排到截止日当天 */
export async function rescheduleReminders(tasks: Task[]): Promise<ScheduleResult> {
  if (!Capacitor.isNativePlatform()) return { ok: true, scheduled: 0 }
  const granted = await ensureNotificationPermission()
  if (!granted) return { ok: false, scheduled: 0, reason: '通知权限被拒绝' }
  await ensureChannel()

  try {
    const pending = await LocalNotifications.getPending()
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      })
    }

    const now = Date.now()
    const today = todayStr()
    const list: any[] = []

    for (const task of tasks) {
      if (!task.due_time || task.archived) continue
      const [h, m] = task.due_time.split(':').map(Number)

      // 收集要排的"距今天数"
      const offsets = new Set<number>()
      for (let offset = 0; offset < DAYS_AHEAD; offset += 1) {
        if (occursOn(task, addDays(today, offset))) offsets.add(offset)
      }
      // 一次性任务的截止日在窗口之外也要排上
      if (task.schedule === 'once' && task.due_date) {
        const diff = dayDiff(today, task.due_date)
        if (diff >= DAYS_AHEAD) offsets.add(diff)
      }

      for (const offset of offsets) {
        const date = addDays(today, offset)
        const at = new Date()
        at.setFullYear(
          Number(date.slice(0, 4)),
          Number(date.slice(5, 7)) - 1,
          Number(date.slice(8, 10)),
        )
        at.setHours(h || 0, m || 0, 0, 0)
        if (at.getTime() <= now + 2000) continue

        list.push({
          id: notifyId(task.id, offset % 7919),
          title: '该做这件事了',
          body: task.title,
          channelId: CHANNEL_ID,
          smallIcon: 'ic_stat_icon',
          schedule: { at, allowWhileIdle: true },
        })
      }
    }

    if (list.length === 0) return { ok: true, scheduled: 0 }

    try {
      await LocalNotifications.schedule({ notifications: list })
    } catch {
      // 精确闹钟没权限时降级为非精确，晚几分钟但总比没有好
      const relaxed = list.map((n) => ({ ...n, schedule: { ...n.schedule, allowWhileIdle: false } }))
      await LocalNotifications.schedule({ notifications: relaxed })
    }

    return { ok: true, scheduled: list.length }
  } catch (err) {
    console.warn('排提醒失败', err)
    return { ok: false, scheduled: 0, reason: (err as Error)?.message ?? String(err) }
  }
}
