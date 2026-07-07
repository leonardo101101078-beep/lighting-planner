// 平移／縮放（§4.1）：
// - 滾輪縮放至游標；觸控板 pinch（ctrlKey wheel）同縮放
// - space+拖曳 / 中鍵 / 右鍵拖曳 = 平移
// - viewport 存 uiStore.viewports[planId]，樓層首次開啟 = 整張底圖 fit
// - wheel 用 addEventListener non-passive（需要 preventDefault）
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import type { PointerEvent as RPointerEvent } from 'react'
import { useUiStore } from '../../store/uiStore'
import type { Viewport } from '../../store/contract'
import type { FloorPlan } from '../../domain/types'
import { screenToWorld } from '../screenToImage'

const MIN_ZOOM = 0.1
const MAX_ZOOM = 20

interface PanState {
  startClientX: number
  startClientY: number
  startVp: Viewport
  rect: DOMRect
}

export function usePanZoom(params: {
  svgRef: React.RefObject<SVGSVGElement | null>
  planId: string | null
  plan: FloorPlan | null
}) {
  const { svgRef, planId, plan } = params
  const viewports = useUiStore((s) => s.viewports)
  const setViewport = useUiStore((s) => s.setViewport)
  const viewport = planId ? (viewports[planId] ?? null) : null

  const spaceHeldRef = useRef(false)
  const panStateRef = useRef<PanState | null>(null)

  // 樓層首次開啟 → viewport = 整張底圖 fit（用 useLayoutEffect 避免初次渲染閃爍）
  useLayoutEffect(() => {
    if (!planId || !plan) return
    if (viewports[planId]) return
    setViewport(planId, { x: 0, y: 0, w: plan.imageNaturalW, h: plan.imageNaturalH })
  }, [planId, plan, viewports, setViewport])

  // space 按住偵測（輸入框聚焦時忽略，避免誤攔文字輸入）
  useEffect(() => {
    function isInputFocused(): boolean {
      const el = document.activeElement
      return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== 'Space' || isInputFocused()) return
      spaceHeldRef.current = true
    }
    function onKeyUp(e: KeyboardEvent) {
      if (e.code === 'Space') spaceHeldRef.current = false
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])

  // 滾輪縮放：非 passive，需 e.preventDefault()
  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !planId || !plan) return
    function onWheel(e: WheelEvent) {
      e.preventDefault()
      const vp = useUiStore.getState().viewports[planId!]
      if (!vp) return
      const m = screenToWorld(svg!, e.clientX, e.clientY)
      const k = Math.exp(e.deltaY * 0.002)
      let newW = vp.w * k
      const minW = plan!.imageNaturalW / MAX_ZOOM
      const maxW = plan!.imageNaturalW / MIN_ZOOM
      newW = Math.min(Math.max(newW, minW), maxW)
      const actualK = newW / vp.w
      const newH = vp.h * actualK
      setViewport(planId!, {
        x: m.x - (m.x - vp.x) * actualK,
        y: m.y - (m.y - vp.y) * actualK,
        w: newW,
        h: newH,
      })
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [svgRef, planId, plan, setViewport])

  const isPanTrigger = useCallback((e: RPointerEvent<SVGSVGElement>) => {
    if (e.button === 1) return true
    if (e.button === 2) return true
    if (e.button === 0 && spaceHeldRef.current) return true
    return false
  }, [])

  const beginPan = useCallback(
    (e: RPointerEvent<SVGSVGElement>) => {
      const svg = svgRef.current
      if (!svg || !planId) return
      const vp = useUiStore.getState().viewports[planId]
      if (!vp) return
      panStateRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        startVp: vp,
        rect: svg.getBoundingClientRect(),
      }
    },
    [svgRef, planId],
  )

  const onPointerMove = useCallback(
    (e: RPointerEvent<SVGSVGElement>) => {
      const st = panStateRef.current
      if (!st || !planId) return
      const dxScreen = e.clientX - st.startClientX
      const dyScreen = e.clientY - st.startClientY
      setViewport(planId, {
        x: st.startVp.x - (dxScreen * st.startVp.w) / st.rect.width,
        y: st.startVp.y - (dyScreen * st.startVp.h) / st.rect.height,
        w: st.startVp.w,
        h: st.startVp.h,
      })
    },
    [planId, setViewport],
  )

  const onPointerUp = useCallback(() => {
    panStateRef.current = null
  }, [])

  const isPanningNow = useCallback(() => panStateRef.current !== null, [])

  const fitToImage = useCallback(() => {
    if (!planId || !plan) return
    setViewport(planId, { x: 0, y: 0, w: plan.imageNaturalW, h: plan.imageNaturalH })
  }, [planId, plan, setViewport])

  const zoomPercent = viewport && plan ? Math.round((plan.imageNaturalW / viewport.w) * 100) : 100

  return { viewport, isPanTrigger, isPanningNow, beginPan, onPointerMove, onPointerUp, fitToImage, zoomPercent }
}
