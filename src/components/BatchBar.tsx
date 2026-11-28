interface Props {
  count: number
  onToggleAll: () => void
  /** 完成按钮文案；传 null 隐藏（项目/随手记没有「完成」语义） */
  onComplete?: () => void
  completeText?: string | null
  deleteText?: string
  onDelete: () => void
  onExit: () => void
  busy?: boolean
}

/** 批量管理模式下吸底的操作条 */
export default function BatchBar({
  count,
  onToggleAll,
  onComplete,
  completeText = '完成',
  deleteText = '删除',
  onDelete,
  onExit,
  busy,
}: Props) {
  return (
    <div className="batchbar">
      <button className="batchbar__btn" onClick={onToggleAll} disabled={busy}>
        全选
      </button>
      {completeText !== null && onComplete ? (
        <button className="batchbar__btn batchbar__btn--ok" onClick={onComplete} disabled={busy || count === 0}>
          {completeText} {count > 0 ? count : ''}
        </button>
      ) : null}
      <button className="batchbar__btn batchbar__btn--del" onClick={onDelete} disabled={busy || count === 0}>
        {deleteText}
      </button>
      <button className="batchbar__btn" onClick={onExit} disabled={busy}>
        退出
      </button>
    </div>
  )
}
