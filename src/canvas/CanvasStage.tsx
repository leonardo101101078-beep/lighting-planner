// 畫布主元件。零 props，全吃 store（uiStore 決定當前樓層/工具/選取，projectStore 決定資料）。
// 事件委派：<svg> 根一支 pointerdown/move/up handler；一律 Pointer Events + setPointerCapture（§4.1）。
// 圖層順序（§4.2）：BaseImage → Zone → Point → Overlay（pointer-events:none）。
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as RPointerEvent } from 'react'
import { useProjectStore } from '../store/projectStore'
import { useUiStore } from '../store/uiStore'
import type { Tool } from '../store/contract'
import { screenToWorld } from './screenToImage'
import { BaseImageLayer } from './layers/BaseImageLayer'
import { ZoneLayer } from './layers/ZoneLayer'
import { CircuitLayer } from './layers/CircuitLayer'
import { LineLayer } from './layers/LineLayer'
import { PointLayer } from './layers/PointLayer'
import { OverlayLayer } from './layers/OverlayLayer'
import { usePanZoom } from './interactions/usePanZoom'
import { useSelectDrag } from './interactions/useSelectDrag'
import { usePlacePoint } from './interactions/usePlacePoint'
import { useDrawZone } from './interactions/useDrawZone'
import { useDrawLine } from './interactions/useDrawLine'
import { useCalibrate } from './interactions/useCalibrate'
import { useCanvasKeyboard } from './interactions/useCanvasKeyboard'
import { CalibrateDialog, CalibrateMagnifier } from '../panels/CalibrateDialog'
import type { XY } from '../domain/types'

const TOOL_LABEL: Record<Tool, string> = {
  select: '選取',
  'place-point': '放置點位',
  'draw-line': '繪製線燈',
  'draw-zone': '繪製分區',
  calibrate: '校準：點擊比例線兩端',
  annotate: '標註（尚未開放）',
}

export function CanvasStage() {
  const svgRef = useRef<SVGSVGElement>(null)
  const [svgWidth, setSvgWidth] = useState(0)

  const plans = useProjectStore((s) => s.project.plans)
  const currentPlanId = useUiStore((s) => s.currentPlanId)
  const setCurrentPlan = useUiStore((s) => s.setCurrentPlan)
  const tool = useUiStore((s) => s.tool)
  const setTool = useUiStore((s) => s.setTool)

  // 規格未定義、自行決定：有底圖卻沒選到樓層時，預設選第一層，避免卡在空白畫面
  useEffect(() => {
    if (plans.length > 0 && !plans.some((p) => p.id === currentPlanId)) {
      setCurrentPlan(plans[0].id)
    }
  }, [plans, currentPlanId, setCurrentPlan])

  const plan = plans.find((p) => p.id === currentPlanId) ?? null

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) setSvgWidth(entry.contentRect.width)
    })
    ro.observe(svg)
    return () => ro.disconnect()
  }, [])

  const panZoom = usePanZoom({ svgRef, planId: currentPlanId, plan })
  const selectDrag = useSelectDrag()
  const placePoint = usePlacePoint()
  const drawZone = useDrawZone()
  const drawLine = useDrawLine()
  // 校準：兩點完成 → 開 CalibrateDialog 輸入實長
  const [calibrateReq, setCalibrateReq] = useState<{ p1: XY; p2: XY } | null>(null)
  const calibrate = useCalibrate((p1, p2) => setCalibrateReq({ p1, p2 }))
  useCanvasKeyboard({ drawZone, drawLine, calibrate })

  const viewport = panZoom.viewport
  const zoomScale = viewport && svgWidth > 0 ? svgWidth / viewport.w : 1

  function handlePointerDown(e: RPointerEvent<SVGSVGElement>) {
    const svg = svgRef.current
    if (!svg) return
    svg.setPointerCapture(e.pointerId)

    // 規格未定義、自行決定：右鍵在放置模式下優先解讀為「退出放置模式」，不觸發平移
    if (tool === 'place-point' && e.button === 2) {
      setTool('select')
      return
    }
    // 右鍵退出線燈繪製：取消當前繪製中的線並回 select（§4.3#6「Esc/右鍵退出」）
    if (tool === 'draw-line' && e.button === 2) {
      drawLine.cancel()
      setTool('select')
      return
    }
    if (panZoom.isPanTrigger(e)) {
      panZoom.beginPan(e)
      return
    }
    const worldPos = screenToWorld(svg, e.clientX, e.clientY)
    if (tool === 'draw-zone') {
      drawZone.onPointerDown(e, worldPos)
      return
    }
    if (tool === 'draw-line') {
      drawLine.onPointerDown(e, worldPos)
      return
    }
    if (tool === 'calibrate') {
      calibrate.onPointerDown(e, worldPos)
      return
    }
    if (tool === 'place-point') {
      placePoint.onPointerDown(e, worldPos)
      return
    }
    selectDrag.onPointerDown(e, worldPos)
  }

  function handlePointerMove(e: RPointerEvent<SVGSVGElement>) {
    if (panZoom.isPanningNow()) {
      panZoom.onPointerMove(e)
      return
    }
    const svg = svgRef.current
    if (!svg) return
    const worldPos = screenToWorld(svg, e.clientX, e.clientY)
    if (tool === 'draw-zone') {
      drawZone.onPointerMove(worldPos, e.shiftKey)
      return
    }
    if (tool === 'draw-line') {
      drawLine.onPointerMove(worldPos, e.shiftKey)
      return
    }
    if (tool === 'calibrate') {
      calibrate.onPointerMove(worldPos, { x: e.clientX, y: e.clientY })
      return
    }
    if (tool === 'select') {
      selectDrag.onPointerMove(e, worldPos)
    }
  }

  function handlePointerUp(e: RPointerEvent<SVGSVGElement>) {
    const svg = svgRef.current
    if (svg) {
      try {
        svg.releasePointerCapture(e.pointerId)
      } catch {
        // 已釋放或未捕捉，忽略
      }
    }
    if (panZoom.isPanningNow()) {
      panZoom.onPointerUp()
      return
    }
    if (!svg) return
    const worldPos = screenToWorld(svg, e.clientX, e.clientY)
    if (tool === 'select') {
      selectDrag.onPointerUp(e, worldPos)
    }
  }

  function handleDoubleClick() {
    if (tool === 'draw-zone') drawZone.onDoubleClick()
    if (tool === 'draw-line') drawLine.onDoubleClick()
  }

  if (plans.length === 0) {
    return (
      <div
        className="canvas-stage"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)' }}
      >
        請先上傳底圖
      </div>
    )
  }

  if (!plan || !viewport) {
    return <div className="canvas-stage" />
  }

  return (
    <div className="canvas-stage" style={{ position: 'relative', overflow: 'hidden', background: '#0d0c0b' }}>
      <svg
        ref={svgRef}
        viewBox={`${viewport.x} ${viewport.y} ${viewport.w} ${viewport.h}`}
        width="100%"
        height="100%"
        style={{ display: 'block', cursor: tool === 'place-point' ? 'crosshair' : 'default', touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        <BaseImageLayer plan={plan} />
        <ZoneLayer planId={plan.id} zoomScale={zoomScale} />
        <CircuitLayer planId={plan.id} zoomScale={zoomScale} />
        <LineLayer planId={plan.id} zoomScale={zoomScale} />
        <PointLayer planId={plan.id} zoomScale={zoomScale} hiddenIds={selectDrag.draggingIds} />
        <OverlayLayer
          zoomScale={zoomScale}
          marqueeRect={selectDrag.marqueeRect}
          dragPreview={selectDrag.dragPreview}
          drawZone={{ vertices: drawZone.vertices, previewPoint: drawZone.previewPoint }}
          drawLine={{ vertices: drawLine.vertices, previewPoint: drawLine.previewPoint }}
          guides={selectDrag.guides}
        />
        {tool === 'calibrate' && (
          <g data-export-exclude pointerEvents="none">
            {calibrate.p1 && calibrate.previewPoint && (
              <line
                x1={calibrate.p1.x} y1={calibrate.p1.y}
                x2={calibrate.previewPoint.x} y2={calibrate.previewPoint.y}
                stroke="#00e5ff" strokeDasharray="6 4" vectorEffect="non-scaling-stroke"
              />
            )}
            {calibrate.magnifier && (
              <CalibrateMagnifier plan={plan} worldPos={calibrate.magnifier.worldPos} zoomScale={zoomScale} />
            )}
          </g>
        )}
      </svg>
      <CalibrateDialog
        open={calibrateReq !== null}
        p1={calibrateReq?.p1 ?? { x: 0, y: 0 }}
        p2={calibrateReq?.p2 ?? { x: 0, y: 0 }}
        planId={plan.id}
        onClose={() => setCalibrateReq(null)}
      />

      <div style={{ position: 'absolute', top: 10, left: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          type="button"
          className={`btn btn-sm ${tool === 'select' ? 'btn-primary' : ''}`}
          onClick={() => setTool('select')}
        >
          選取
        </button>
        <button
          type="button"
          className={`btn btn-sm ${tool === 'draw-zone' ? 'btn-primary' : ''}`}
          onClick={() => setTool('draw-zone')}
        >
          繪製分區
        </button>
        <button
          type="button"
          className={`btn btn-sm ${tool === 'draw-line' ? 'btn-primary' : ''}`}
          onClick={() => setTool('draw-line')}
        >
          繪製線燈
        </button>
        <span className="badge">{TOOL_LABEL[tool]}</span>
      </div>

      <div style={{ position: 'absolute', bottom: 10, right: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
        <span className="badge">{panZoom.zoomPercent}%</span>
        <button type="button" className="btn btn-sm" onClick={panZoom.fitToImage}>
          縮放至全圖
        </button>
      </div>
    </div>
  )
}
