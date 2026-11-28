import { ProjectColor } from '../types'

export interface ColorToken {
  key: ProjectColor
  label: string
  /** 主色，用于进度条、竖线 */
  main: string
  /** 浅底，用于标签背景 */
  soft: string
  /** 深一点的文字色，保证在浅底上可读 */
  ink: string
}

export const PROJECT_COLORS: ColorToken[] = [
  { key: 'indigo', label: '靛蓝', main: '#4c6ef5', soft: '#eef1fe', ink: '#3b5bd9' },
  { key: 'rose', label: '玫红', main: '#ef5b7b', soft: '#fdeef2', ink: '#d33a5e' },
  { key: 'amber', label: '琥珀', main: '#e59a2f', soft: '#fdf2e2', ink: '#b8730f' },
  { key: 'teal', label: '青绿', main: '#2f9e6e', soft: '#eaf6f0', ink: '#1f7a53' },
  { key: 'violet', label: '紫罗兰', main: '#8b5cf6', soft: '#f2ecfe', ink: '#6d3fd4' },
  { key: 'slate', label: '石板灰', main: '#64748b', soft: '#eef1f5', ink: '#4a5a70' },
]

const MAP = new Map<string, ColorToken>(PROJECT_COLORS.map((c) => [c.key, c]))

export function colorOf(key: string | null | undefined): ColorToken {
  return MAP.get(key ?? '') ?? PROJECT_COLORS[0]
}
