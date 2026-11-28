import { useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'

const LONG_PRESS_MS = 480

/**
 * 长按触发 onLongPress，正常点按触发 onClick。
 * 长按后抬起时不会误触发 click。
 *
 * 注意：不要监听 pointermove —— 手指按下后的轻微抖动会立刻触发 move，
 * 把长按计时器清掉（TaskRow 能用而卡片不能用的根因）。
 * 滚动时浏览器会自动发 pointercancel，计时器照样能被清掉。
 */
export function useLongPress(onLongPress: (() => void) | undefined, onClick: () => void) {
  const timer = useRef<number | null>(null)
  const fired = useRef(false)

  const clear = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }

  const onPointerDown = () => {
    if (!onLongPress) return
    fired.current = false
    timer.current = window.setTimeout(() => {
      fired.current = true
      onLongPress()
    }, LONG_PRESS_MS)
  }

  const onPointerUp = () => clear()
  const onPointerLeave = () => clear()
  const onPointerCancel = () => clear()

  const onContextMenu = (e: MouseEvent) => {
    // 长按不该弹出系统菜单（安卓 WebView 里会打断计时器）
    if (onLongPress) e.preventDefault()
  }

  const handleClick = (e: MouseEvent) => {
    if (fired.current) {
      e.preventDefault()
      return
    }
    onClick()
  }

  return {
    onPointerDown,
    onPointerUp,
    onPointerLeave,
    onPointerCancel,
    onContextMenu,
    onClick: handleClick,
  }
}
