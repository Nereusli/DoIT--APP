/**
 * 主题色系：莫兰迪 / 渐变淡色系列。
 * 每套主题就是一组 CSS 变量覆盖，挂在 <html data-theme="xxx"> 上生效。
 */

export interface ThemeDef {
  key: string
  name: string
  /** 预览色（选择器里的小圆点，取 accent） */
  accent: string
  /** 预览色第二段，体现渐变感 */
  soft: string
}

export const THEMES: ThemeDef[] = [
  { key: 'indigo', name: '经典靛蓝', accent: '#4c6ef5', soft: '#eef1fe' },
  { key: 'rose', name: '豆沙玫瑰', accent: '#c26d7d', soft: '#f7edef' },
  { key: 'sage', name: '抹茶灰绿', accent: '#7f9b87', soft: '#eef3ef' },
  { key: 'mist', name: '雾霾蓝', accent: '#7d97b8', soft: '#edf1f7' },
  { key: 'lilac', name: '藕荷雾紫', accent: '#9a8bb8', soft: '#f1eef7' },
  { key: 'oat', name: '燕麦奶茶', accent: '#b58d6f', soft: '#f6f0e9' },
]

export const DEFAULT_THEME = 'indigo'

export function isThemeKey(v: string | null | undefined): v is string {
  return !!v && THEMES.some((t) => t.key === v)
}

export function themeName(key: string | null | undefined): string {
  return THEMES.find((t) => t.key === key)?.name ?? '经典靛蓝'
}
