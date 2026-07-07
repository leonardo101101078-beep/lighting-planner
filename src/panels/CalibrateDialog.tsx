// 校準對話框（§4.3#14）：兩點完成後彈出，輸入實長 cm 寫入 plan.calibration。
// 已校準樓層提供「重新校準（取代）」／「驗證線（不取代，僅比對，差 >5% 警告）」兩種模式。
// 同檔匯出 CalibrateMagnifier（放大鏡，§4.3#14「放大狀態下點兩點」）：
// 選擇放在本檔而非 useCalibrate.ts 的理由——它是純畫面元件（SVG JSX），
// useCalibrate.ts 只管互動狀態，兩者職責分離；由呼叫端（CanvasStage/OverlayLayer）在游標移動時取用。
import { useEffect, useState } from 'react'
import { useProjectStore } from '../store/projectStore'
import { useUiStore } from '../store/uiStore'
import { dist } from '../domain/geometry'
import { pxPerCm, verifyCalibration } from '../domain/calibration'
import type { FloorPlan, XY } from '../domain/types'

interface Props {
  open: boolean
  p1: XY | null
  p2: XY | null
  planId: string | null
  onClose: () => void
}

export function CalibrateDialog({ open, p1, p2, planId, onClose }: Props) {
  const project = useProjectStore((s) => s.project)
  const updatePlan = useProjectStore((s) => s.updatePlan)
  const setTool = useUiStore((s) => s.setTool)
  const showToast = useUiStore((s) => s.showToast)

  const plan = planId ? (project.plans.find((pl) => pl.id === planId) ?? null) : null

  const [realLengthCm, setRealLengthCm] = useState('')
  const [mode, setMode] = useState<'recalibrate' | 'verify'>('recalibrate')

  // 每次開啟重置輸入（比照 ExportDialog 的開啟重置慣例）。
  useEffect(() => {
    if (open) {
      setRealLengthCm('')
      setMode('recalibrate')
    }
  }, [open])

  if (!open || !plan || !p1 || !p2) return null

  const hasExisting = plan.calibration != null
  const lengthValue = Number(realLengthCm)
  const validLength = realLengthCm.trim() !== '' && Number.isFinite(lengthValue) && lengthValue > 0

  const candidatePpc = validLength ? dist(p1, p2) / lengthValue : null
  const existingPpc = pxPerCm(plan)
  const verification =
    mode === 'verify' && hasExisting && existingPpc != null && candidatePpc != null
      ? verifyCalibration(existingPpc, candidatePpc)
      : null

  function handleClose() {
    onClose()
    setTool('select')
  }

  function handleConfirm() {
    if (!validLength || !plan || !p1 || !p2) return

    if (mode === 'verify') {
      // 驗證線：不取代既有校準，僅比對回報。
      if (verification?.unreliable) {
        showToast('warn', `此圖比例不可靠（偏差 ${verification.deviationPct.toFixed(1)}%）`)
      }
      return
    }

    updatePlan(plan.id, { calibration: { p1, p2, realLengthCm: lengthValue } })
    handleClose()
  }

  return (
    <div className="dialog-backdrop" onClick={handleClose}>
      <div className="dialog" style={{ width: 420 }} onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <span className="dialog-title">校準比例</span>
          <button type="button" className="btn btn-sm" onClick={handleClose}>
            關閉
          </button>
        </div>

        <p style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 10 }}>
          重新校準不影響任何點位座標，只有衍生的實長／坪數會改變。
        </p>

        {hasExisting && (
          <div className="field" style={{ marginBottom: 10 }}>
            <span className="field-label">此樓層已校準</span>
            <div style={{ display: 'flex', gap: 12 }}>
              <label className="checkbox-label">
                <input
                  type="radio"
                  name="calibrate-mode"
                  checked={mode === 'recalibrate'}
                  onChange={() => setMode('recalibrate')}
                />
                重新校準（取代）
              </label>
              <label className="checkbox-label">
                <input
                  type="radio"
                  name="calibrate-mode"
                  checked={mode === 'verify'}
                  onChange={() => setMode('verify')}
                />
                驗證線（不取代，僅比對）
              </label>
            </div>
          </div>
        )}

        <div className="field">
          <span className="field-label">實際長度 cm</span>
          <input
            className="input"
            type="number"
            autoFocus
            value={realLengthCm}
            onChange={(e) => setRealLengthCm(e.target.value)}
          />
        </div>

        {mode === 'verify' && verification && (
          <div
            style={{
              fontSize: 12,
              marginTop: 8,
              color: verification.unreliable ? 'var(--danger)' : '#5fae6a',
            }}
          >
            {verification.unreliable
              ? `此圖比例不可靠（偏差 ${verification.deviationPct.toFixed(1)}%）`
              : `比例可靠（偏差 ${verification.deviationPct.toFixed(1)}%）`}
          </div>
        )}

        <div className="dialog-footer">
          <button type="button" className="btn" onClick={handleClose}>
            取消
          </button>
          <button type="button" className="btn btn-primary" disabled={!validLength} onClick={handleConfirm}>
            {mode === 'verify' ? '比對' : '確認'}
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * 校準放大鏡（§4.3#14）：圓形 clipPath 內放同一張底圖 <image>，以游標世界座標為中心放大 3x，
 * 直徑約螢幕 120px（換算世界半徑 = 60 / zoomScale，比照既有 OverlayLayer 的 `r = 7 / zoomScale` 手法）。
 * 畫在 overlay 層（world 座標系），非 HTML 疊層，故只需 worldPos，不需 screenPos。
 */
export function CalibrateMagnifier({
  plan,
  worldPos,
  zoomScale,
}: {
  plan: FloorPlan
  worldPos: XY
  zoomScale: number
}) {
  const screenDiameterPx = 120
  const zoom = 3
  const rWorld = screenDiameterPx / 2 / zoomScale
  const clipId = `calibrate-magnifier-clip-${plan.id}`

  return (
    <g pointerEvents="none">
      <defs>
        <clipPath id={clipId}>
          <circle cx={worldPos.x} cy={worldPos.y} r={rWorld} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <image
          href={plan.imageDataUrl}
          x={0}
          y={0}
          width={plan.imageNaturalW}
          height={plan.imageNaturalH}
          transform={`translate(${worldPos.x} ${worldPos.y}) scale(${zoom}) translate(${-worldPos.x} ${-worldPos.y})`}
        />
      </g>
      <circle cx={worldPos.x} cy={worldPos.y} r={rWorld} fill="none" stroke="#c9a86a" strokeWidth={2 / zoomScale} />
      <line
        x1={worldPos.x - rWorld * 0.3}
        y1={worldPos.y}
        x2={worldPos.x + rWorld * 0.3}
        y2={worldPos.y}
        stroke="#c9a86a"
        strokeWidth={1 / zoomScale}
      />
      <line
        x1={worldPos.x}
        y1={worldPos.y - rWorld * 0.3}
        x2={worldPos.x}
        y2={worldPos.y + rWorld * 0.3}
        stroke="#c9a86a"
        strokeWidth={1 / zoomScale}
      />
    </g>
  )
}
