import { ViewKey } from '../types'

interface Props {
  active: ViewKey
  onChange: (v: ViewKey) => void
}

const ICONS: Record<ViewKey, JSX.Element> = {
  today: (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
      <circle cx="12" cy="12" r="8.2" />
      <path d="M8.4 12.2l2.6 2.6 4.6-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  plan: (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
      <rect x="3.6" y="5.2" width="16.8" height="15" rx="2.6" />
      <path d="M8 3.4v3.4M16 3.4v3.4M3.6 10.2h16.8" strokeLinecap="round" />
      <path d="M7.4 13.6h3.2M7.4 16.8h6.4" strokeLinecap="round" />
    </svg>
  ),
  project: (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
      <path d="M12 3.4l8 4.2-8 4.2-8-4.2 8-4.2z" strokeLinejoin="round" />
      <path d="M4 12.2l8 4.2 8-4.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 16.4l8 4.2 8-4.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  long: (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
      <circle cx="12" cy="12" r="8.2" />
      <circle cx="12" cy="12" r="3.6" />
    </svg>
  ),
  notes: (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
      <path d="M5.4 4.6h9.2l4 4v10.8a1.6 1.6 0 0 1-1.6 1.6H5.4a1.6 1.6 0 0 1-1.6-1.6V6.2a1.6 1.6 0 0 1 1.6-1.6z" strokeLinejoin="round" />
      <path d="M14.4 4.8v4h4" strokeLinejoin="round" />
      <path d="M7.6 13h7M7.6 16.2h4.6" strokeLinecap="round" />
    </svg>
  ),
  history: (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
      <path d="M3.8 12a8.2 8.2 0 1 0 2.6-6" strokeLinecap="round" />
      <path d="M3.6 4.6v4.2h4.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 7.8V12l3 1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
}

const LABELS: Record<ViewKey, string> = {
  today: '今日',
  plan: '计划',
  project: '项目',
  long: '长期',
  notes: '随手记',
  history: '历史',
}

export default function TabBar({ active, onChange }: Props) {
  const keys: ViewKey[] = ['today', 'plan', 'project', 'long', 'notes', 'history']
  return (
    <nav className="tabbar">
      {keys.map((k) => (
        <button
          key={k}
          className={active === k ? 'tab tab--active' : 'tab'}
          onClick={() => onChange(k)}
        >
          <span className="tab__icon">{ICONS[k]}</span>
          <span>{LABELS[k]}</span>
        </button>
      ))}
    </nav>
  )
}
