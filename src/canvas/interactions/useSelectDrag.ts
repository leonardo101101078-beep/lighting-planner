// select 工具狀態機：idle → maybe-drag → dragging | marquee（§4.1、§4.3#1,2,3,12）。
// 拖曳中用本地 state 跟手（多選一起動），pointerup 才 movePoints 一次 commit，並依 zoneIdLocked 重判歸區。
// 選取放 uiStore（不進 undo）。讀寫最新狀態一律透過 getState()，避免同一手勢內閉包過期。
// 吸附（§4.3#9）：單點拖曳時接吸附（跟手＋輔助線）；規格未定義、自行決定：多選拖曳不吸附
// （多點同時吸附語意不明確，維持 MVP 最簡，只做單點）。
import { useRef, useState } from 'react'
import type { PointerEvent as RPointerEvent } from 'react'
import { useProjectStore } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'
import { assignZone } from '../../domain/zoneAssign'
import { snap, type SnapGuide } from './snapping'
import type { XY } from '../../domain/types'

type Phase = 'idle' | 'maybe-drag' | 'dragging' | 'maybe-marquee' | 'marquee'

interface Candidate {
  id: string
  startWorld: XY
  startScreen: XY
  shiftKey: boolean
}

const DRAG_THRESHOLD_PX = 4

export function useSelectDrag() {
  const phaseRef = useRef<Phase>('idle')
  const candidateRef = useRef<Candidate | null>(null)
  const marqueeStartRef = useRef<XY | null>(null)
  const dragOriginRef = useRef<Map<string, XY> | null>(null)
  const altCycleRef = useRef<{ ids: string[]; idx: number } | null>(null)

  const [dragPreview, setDragPreview] = useState<Map<string, XY> | null>(null)
  const [marqueeRect, setMarqueeRect] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)
  const [guides, setGuides] = useState<SnapGuide[]>([])

  function hitId(e: RPointerEvent<SVGSVGElement>): string | null {
    const target = e.target as Element
    const el = target.closest ? target.closest('[data-id]') : null
    return el ? el.getAttribute('data-id') : null
  }

  // 單點拖曳吸附：把 raw 位置過 snap()，others 排除被拖點自身；多選（size !== 1）不吸附
  function applySnapIfSingle(
    raw: Map<string, XY>,
    svg: SVGSVGElement,
  ): { positions: Map<string, XY>; guides: SnapGuide[] } {
    if (raw.size !== 1) return { positions: raw, guides: [] }
    const [[draggedId, rawPos]] = Array.from(raw.entries())
    const planId = useUiStore.getState().currentPlanId
    const vp = planId ? useUiStore.getState().viewports[planId] : undefined
    const rect = svg.getBoundingClientRect()
    const tolerance = vp && rect.width > 0 ? (8 * vp.w) / rect.width : 0
    if (tolerance <= 0) return { positions: raw, guides: [] }
    const { project } = useProjectStore.getState()
    const others = project.points
      .filter((p) => p.id !== draggedId && p.planId === planId)
      .map((p) => ({ x: p.x, y: p.y }))
    const result = snap(rawPos, others, tolerance)
    const positions = new Map(raw)
    positions.set(draggedId, result.pos)
    return { positions, guides: result.guides }
  }

  function onPointerDown(e: RPointerEvent<SVGSVGElement>, worldPos: XY) {
    if (e.button !== 0) return
    const ui = useUiStore.getState()
    const id = hitId(e)
    const screenPos = { x: e.clientX, y: e.clientY }

    // #12 Alt+click 循環選取同位置疊放元素
    if (id && e.altKey) {
      const stackEls = document.elementsFromPoint(e.clientX, e.clientY)
      const ids: string[] = []
      for (const el of stackEls) {
        const dataEl = el.closest('[data-id]')
        if (!dataEl) continue
        const stackId = dataEl.getAttribute('data-id')!
        if (!ids.includes(stackId)) ids.push(stackId)
      }
      const prev = altCycleRef.current
      const sameStack = !!prev && prev.ids.length === ids.length && prev.ids.every((v, i) => v === ids[i])
      const idx = sameStack ? (prev!.idx + 1) % ids.length : 0
      altCycleRef.current = { ids, idx }
      if (ids.length > 0) ui.setSelection(new Set([ids[idx]]))
      phaseRef.current = 'idle'
      return
    }

    if (id) {
      const alreadySelected = ui.selection.has(id)
      if (!e.shiftKey && !alreadySelected) {
        ui.setSelection(new Set([id]))
      }
      candidateRef.current = { id, startWorld: worldPos, startScreen: screenPos, shiftKey: e.shiftKey }
      phaseRef.current = 'maybe-drag'
      return
    }

    // 空白處：可能是 marquee 起點，也可能是單純清空選取的 click
    marqueeStartRef.current = worldPos
    candidateRef.current = { id: '', startWorld: worldPos, startScreen: screenPos, shiftKey: e.shiftKey }
    phaseRef.current = 'maybe-marquee'
  }

  function onPointerMove(e: RPointerEvent<SVGSVGElement>, worldPos: XY) {
    const cand = candidateRef.current
    if (!cand) return
    const screenPos = { x: e.clientX, y: e.clientY }
    const moved = Math.hypot(screenPos.x - cand.startScreen.x, screenPos.y - cand.startScreen.y) > DRAG_THRESHOLD_PX

    if (phaseRef.current === 'maybe-drag' && moved) {
      // 規格未定義、自行決定：Shift+拖曳不移動點位，維持 maybe-drag 直到 pointerup 才判定 toggle
      if (cand.shiftKey) return
      phaseRef.current = 'dragging'
      const { project } = useProjectStore.getState()
      const selection = useUiStore.getState().selection
      const origin = new Map<string, XY>()
      for (const p of project.points) {
        if (selection.has(p.id)) origin.set(p.id, { x: p.x, y: p.y })
      }
      dragOriginRef.current = origin
      setDragPreview(new Map(origin))
      return
    }

    if (phaseRef.current === 'dragging' && dragOriginRef.current) {
      const dx = worldPos.x - cand.startWorld.x
      const dy = worldPos.y - cand.startWorld.y
      const raw = new Map<string, XY>()
      for (const [id, pos] of dragOriginRef.current) raw.set(id, { x: pos.x + dx, y: pos.y + dy })
      const { positions, guides: nextGuides } = applySnapIfSingle(raw, e.currentTarget)
      setDragPreview(positions)
      setGuides(nextGuides)
      return
    }

    if (phaseRef.current === 'maybe-marquee' && moved) {
      phaseRef.current = 'marquee'
    }

    if (phaseRef.current === 'marquee' && marqueeStartRef.current) {
      const start = marqueeStartRef.current
      const rect = {
        x0: Math.min(start.x, worldPos.x),
        y0: Math.min(start.y, worldPos.y),
        x1: Math.max(start.x, worldPos.x),
        y1: Math.max(start.y, worldPos.y),
      }
      setMarqueeRect(rect)

      const planId = useUiStore.getState().currentPlanId
      const { project } = useProjectStore.getState()
      const ids = new Set<string>()
      for (const p of project.points) {
        if (p.planId !== planId) continue
        if (p.x >= rect.x0 && p.x <= rect.x1 && p.y >= rect.y0 && p.y <= rect.y1) ids.add(p.id)
      }
      for (const l of project.lines) {
        if (l.planId !== planId) continue
        if (l.vertices.some((v) => v.x >= rect.x0 && v.x <= rect.x1 && v.y >= rect.y0 && v.y <= rect.y1)) ids.add(l.id)
      }
      useUiStore.getState().setSelection(ids)
    }
  }

  function onPointerUp(e: RPointerEvent<SVGSVGElement>, worldPos: XY) {
    const cand = candidateRef.current
    const phase = phaseRef.current
    const ui = useUiStore.getState()

    if (phase === 'dragging' && dragOriginRef.current && cand) {
      const { project, movePoints } = useProjectStore.getState()
      const dx = worldPos.x - cand.startWorld.x
      const dy = worldPos.y - cand.startWorld.y
      const raw = new Map<string, XY>()
      for (const [id, pos] of dragOriginRef.current) raw.set(id, { x: pos.x + dx, y: pos.y + dy })
      const { positions } = applySnapIfSingle(raw, e.currentTarget)
      const moves = Array.from(positions.entries()).map(([id, pos]) => {
        const point = project.points.find((p) => p.id === id)!
        const zoneId = point.zoneIdLocked ? point.zoneId : assignZone(pos, point.planId, project.zones)
        return { id, x: pos.x, y: pos.y, zoneId }
      })
      movePoints(moves)
      setDragPreview(null)
      setGuides([])
      dragOriginRef.current = null
    } else if (phase === 'maybe-drag' && cand) {
      // 純點選（無拖曳）：非 shift 已於 pointerdown 設過選取；shift 則於此 toggle
      if (cand.shiftKey) ui.toggleSelect(cand.id)
    } else if (phase === 'marquee') {
      setMarqueeRect(null)
    } else if (phase === 'maybe-marquee') {
      // 規格未定義、自行決定：空白處單純點擊（無拖曳）= 清空選取
      ui.setSelection(new Set())
    }

    phaseRef.current = 'idle'
    candidateRef.current = null
    marqueeStartRef.current = null
  }

  const draggingIds = dragPreview ? new Set(dragPreview.keys()) : new Set<string>()

  return { onPointerDown, onPointerMove, onPointerUp, dragPreview, marqueeRect, draggingIds, guides }
}
