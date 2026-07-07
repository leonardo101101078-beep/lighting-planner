// AI 草稿匯入對話框（設計書 §5 AiImportDialog、§7）。
// 貼 JSON 或選 .json 檔＋選目標樓層 →「匯入」→ importAiDraft（內含 schema 驗證）→ addPoints →
// 顯示報告 →「完成並全選草稿點」：全選剛匯入的點＋切回 select 工具，整批平移交給既有多選拖曳/方向鍵。
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useProjectStore } from '../store/projectStore'
import { useUiStore } from '../store/uiStore'
import { importAiDraft } from '../import/aiDraft/importAiDraft'
import type { AiImportReport } from '../import/aiDraft/importAiDraft'

interface Props {
  open: boolean
  onClose: () => void
}

export function AiImportDialog({ open, onClose }: Props) {
  const project = useProjectStore((s) => s.project)
  const addPoints = useProjectStore((s) => s.addPoints)

  const currentPlanId = useUiStore((s) => s.currentPlanId)
  const setSelection = useUiStore((s) => s.setSelection)
  const setTool = useUiStore((s) => s.setTool)
  const showToast = useUiStore((s) => s.showToast)

  const [text, setText] = useState('')
  const [targetPlanId, setTargetPlanId] = useState('')
  const [report, setReport] = useState<AiImportReport | null>(null)
  const [importedIds, setImportedIds] = useState<string[]>([])

  const fileInputRef = useRef<HTMLInputElement>(null)

  // 每次開啟重置輸入（比照 CalibrateDialog/ExportDialog 的開啟重置慣例）。
  useEffect(() => {
    if (open) {
      setText('')
      setTargetPlanId(currentPlanId ?? project.plans[0]?.id ?? '')
      setReport(null)
      setImportedIds([])
    }
  }, [open, currentPlanId, project.plans])

  if (!open) return null

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    file
      .text()
      .then((content) => setText(content))
      .catch(() => showToast('error', '檔案讀取失敗'))
  }

  function handleImport() {
    if (!targetPlanId) {
      showToast('error', '請先選擇目標樓層')
      return
    }
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      showToast('error', 'JSON 格式錯誤，無法解析')
      return
    }
    try {
      const result = importAiDraft(json, project, targetPlanId)
      addPoints(result.points)
      setReport(result.report)
      setImportedIds(result.points.map((p) => p.id))
      showToast('info', `已匯入 ${result.points.length} 顆草稿點`)
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'AI 草稿匯入失敗')
    }
  }

  function handleFinish() {
    setSelection(new Set(importedIds))
    setTool('select')
    onClose()
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" style={{ width: 520, maxHeight: '85vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <span className="dialog-title">匯入 AI 草稿</span>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            關閉
          </button>
        </div>

        <div className="field">
          <span className="field-label">目標樓層</span>
          <select className="select" value={targetPlanId} onChange={(e) => setTargetPlanId(e.target.value)}>
            {project.plans.length === 0 && <option value="">尚無樓層，請先上傳底圖</option>}
            {project.plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <span className="field-label">AI 草稿 JSON</span>
          <textarea
            className="input"
            style={{ width: '100%', height: 180, fontFamily: 'monospace', fontSize: 12, resize: 'vertical' }}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="貼上 AI 讀圖產出的 JSON（見設計書 §7）"
          />
        </div>

        <button type="button" className="btn btn-sm" onClick={() => fileInputRef.current?.click()}>
          選取 .json 檔案
        </button>
        <input ref={fileInputRef} type="file" accept="application/json" hidden onChange={handleFileChange} />

        {report && (
          <div className="property-panel__section" style={{ marginTop: 12, fontSize: 12 }}>
            <div className="property-panel__section-title">匯入報告</div>
            <div>
              總數：{report.total}　歸區成功：{report.matchedZone}　燈型比對成功：{report.matchedFixture}
            </div>
            {report.unmatchedZone.length > 0 && (
              <div style={{ color: 'var(--warn)', marginTop: 4 }}>
                未對應區（已進未分區桶）：{report.unmatchedZone.join('、')}
              </div>
            )}
            {report.unmatchedFixture.length > 0 && (
              <div style={{ color: 'var(--warn)', marginTop: 4 }}>
                未對應燈型（未指定型號）：{report.unmatchedFixture.join('、')}
              </div>
            )}
            <p style={{ color: 'var(--text-dim)', marginTop: 8 }}>
              草稿點不進匯出彙總（summary 已排除 draft），需逐點或批次「轉正式」才會列入報表。
            </p>
            <p style={{ color: 'var(--text-dim)' }}>已全選草稿點：直接拖曳或方向鍵可整批平移。</p>
            <button type="button" className="btn btn-primary btn-block" style={{ marginTop: 8 }} onClick={handleFinish}>
              完成並全選草稿點
            </button>
          </div>
        )}

        <div className="dialog-footer">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!text.trim() || !targetPlanId}
            onClick={handleImport}
          >
            匯入
          </button>
        </div>
      </div>
    </div>
  )
}
