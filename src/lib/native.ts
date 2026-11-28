import { Capacitor, registerPlugin } from '@capacitor/core'

interface DoitBridgePlugin {
  isBatteryIgnored(): Promise<{ ignored: boolean }>
  requestBatteryIgnore(): Promise<{ ignored?: boolean; requested?: boolean }>
  setClockAlarm(opts: {
    hour: number
    minute: number
    label: string
    days?: number[]
    skipUi?: boolean
  }): Promise<{ ok: boolean }>
  showAlarms(): Promise<void>
}

const webStub: DoitBridgePlugin = {
  isBatteryIgnored: async () => ({ ignored: false }),
  requestBatteryIgnore: async () => ({ ignored: false }),
  setClockAlarm: async () => ({ ok: false }),
  showAlarms: async () => undefined,
}

const bridge = Capacitor.isNativePlatform()
  ? registerPlugin<DoitBridgePlugin>('DoitBridge', { web: webStub })
  : webStub

export { bridge as DoitBridge }

export interface AlarmSyncResult {
  ok: boolean
  reason?: string
}

/**
 * 把任务的提醒时间写入系统时钟的闹钟。
 * - 每周循环：EXTRA_DAYS 指定周几，循环闹钟
 * - 一次性且截止日就是今天：一次性闹钟
 * - 其他（间隔循环 / 未来某天的一次性）：系统闹钟 intent 不支持指定日期，跳过并说明
 */
export async function syncTaskToClock(task: {
  title: string
  schedule: string
  weekdays: number[] | null
  due_time: string
  due_date: string | null
}): Promise<AlarmSyncResult> {
  if (!Capacitor.isNativePlatform()) return { ok: false, reason: '网页版不支持' }
  if (!task.due_time) return { ok: false, reason: '没有设置提醒时间' }
  const [h, m] = task.due_time.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return { ok: false, reason: '提醒时间格式不对' }

  try {
    if (task.schedule === 'weekly') {
      const days = (task.weekdays ?? []).filter((d) => d >= 0 && d <= 6).map((d) => (d === 0 ? 7 : d))
      if (days.length === 0) return { ok: false, reason: '每周任务没有勾选周几' }
      await bridge.setClockAlarm({ hour: h, minute: m, label: `DoIT · ${task.title}`, days, skipUi: true })
      return { ok: true }
    }
    if (task.schedule === 'once') {
      const today = new Date()
      const yy = today.getFullYear()
      const mm = String(today.getMonth() + 1).padStart(2, '0')
      const dd = String(today.getDate()).padStart(2, '0')
      const todayStr = `${yy}-${mm}-${dd}`
      if (task.due_date && task.due_date < todayStr) return { ok: false, reason: '任务已过期' }
      if (task.due_date && task.due_date > todayStr) {
        return { ok: false, reason: '系统闹钟不支持指定日期，仅排了本地通知' }
      }
      await bridge.setClockAlarm({ hour: h, minute: m, label: `DoIT · ${task.title}`, days: [], skipUi: true })
      return { ok: true }
    }
    return { ok: false, reason: '系统闹钟不支持循环间隔，仅排了本地通知' }
  } catch (e) {
    const msg = (e as Error)?.message ?? String(e)
    if (/not implemented/i.test(msg)) {
      return { ok: false, reason: '当前 APK 版本太旧，请安装 v2.1 以上版本' }
    }
    return { ok: false, reason: msg }
  }
}
