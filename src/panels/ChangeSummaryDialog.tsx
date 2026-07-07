// 變更摘要對話框 — 設計書 §5「對話框」／§6.4。顯示 diff.ts 產出的文字並可下載 .txt。
interface Props {
  open: boolean
  onClose: () => void
  text: string
  fileName: string
}

function downloadText(text: string, fileName: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // 延遲 revoke：立即撤銷可能讓瀏覽器來不及開始下載
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function ChangeSummaryDialog({ open, onClose, text, fileName }: Props) {
  if (!open) return null

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <span className="dialog-title">變更摘要</span>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            關閉
          </button>
        </div>

        <pre
          style={{
            maxHeight: '60vh',
            overflow: 'auto',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            fontSize: 12,
            whiteSpace: 'pre-wrap',
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            borderRadius: 4,
            padding: 10,
            margin: 0,
          }}
        >
          {text}
        </pre>

        <div className="dialog-footer">
          <button type="button" className="btn" onClick={() => downloadText(text, fileName)}>
            下載 .txt
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            關閉
          </button>
        </div>
      </div>
    </div>
  )
}
