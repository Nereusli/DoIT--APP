import { useState } from 'react'

interface Props {
  onTask: () => void
  onProject: () => void
  onNote: () => void
}

/** 右下角加号：点开是「任务 / 项目 / 随手记」三选一 */
export default function QuickAdd({ onTask, onProject, onNote }: Props) {
  const [open, setOpen] = useState(false)

  const pick = (fn: () => void) => {
    setOpen(false)
    fn()
  }

  return (
    <>
      {open ? <div className="fabmask" onClick={() => setOpen(false)} /> : null}

      <div className={open ? 'fabmenu fabmenu--open' : 'fabmenu'}>
        <button className="fabitem" onClick={() => pick(onTask)} style={{ animationDelay: '0ms' }}>
          <span className="fabitem__label">任务</span>
          <span className="fabitem__icon fabitem__icon--task">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="8" />
              <path d="M8.5 12.2l2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>

        <button className="fabitem" onClick={() => pick(onProject)} style={{ animationDelay: '45ms' }}>
          <span className="fabitem__label">项目</span>
          <span className="fabitem__icon fabitem__icon--project">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 3.6l7.6 4L12 11.6 4.4 7.6 12 3.6z" strokeLinejoin="round" />
              <path d="M4.6 12.4l7.4 3.9 7.4-3.9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>

        <button className="fabitem" onClick={() => pick(onNote)} style={{ animationDelay: '90ms' }}>
          <span className="fabitem__label">随手记</span>
          <span className="fabitem__icon fabitem__icon--note">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5.5 4.5h9l4 4v11a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 19.5V6a1.5 1.5 0 0 1 1.5-1.5z" strokeLinejoin="round" />
              <path d="M14.2 4.7v4h4" strokeLinejoin="round" />
            </svg>
          </span>
        </button>
      </div>

      <button
        className={open ? 'fab fab--open' : 'fab'}
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? '收起' : '新建'}
      >
        <span className="fab__plus">+</span>
      </button>
    </>
  )
}
