// draw-line 工具（§4.3#6）：click 加頂點、游標跟隨預覽段、雙擊或 Enter 結束（≥2 頂點才成立）、
// Esc 取消、Backspace 退頂點、Shift 鎖 0/45/90° 對上一頂點。比照 useDrawZone 的實作模式。
// 完成後 addLine，並【停留在 draw-line 模式】（§4.3#8 放置黏性：同款可連續畫線），
// 不切換工具、不變更選取，與 usePlacePoint 放完不選取新點的作法一致。
import { useState } from 'react'
import type { PointerEvent as RPointerEvent } from 'react'
import { useProjectStore } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'
import { assignZoneForLine } from '../../domain/zoneAssign'
import type { LineFixture, XY } from '../../domain/types'

/** Shift 鎖定：以 45° 為步進，鎖定角度後投影到該射線上。（比照 useDrawZone） */
function snapAngle(from: XY, to: XY): XY {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy)
  if (distance === 0) return to
  const step = Math.PI / 4
  const angle = Math.round(Math.atan2(dy, dx) / step) * step
  return { x: from.x + Math.cos(angle) * distance, y: from.y + Math.sin(angle) * distance }
}

export function useDrawLine() {
  const [vertices, setVertices] = useState<XY[]>([])
  const [previewPoint, setPreviewPoint] = useState<XY | null>(null)

  const isDrawing = vertices.length > 0

  function onPointerDown(e: RPointerEvent<SVGSVGElement>, worldPos: XY) {
    if (e.button !== 0) return
    setVertices((prev) => {
      const pos = e.shiftKey && prev.length > 0 ? snapAngle(prev[prev.length - 1], worldPos) : worldPos
      return [...prev, pos]
    })
  }

  function onPointerMove(worldPos: XY, shiftKey: boolean) {
    if (vertices.length === 0) {
      setPreviewPoint(null)
      return
    }
    const pos = shiftKey ? snapAngle(vertices[vertices.length - 1], worldPos) : worldPos
    setPreviewPoint(pos)
  }

  function finish() {
    // 副作用不可放進 setState updater（StrictMode 會執行兩次 → 重複建線，前車之鑑見 useDrawZone）
    const prev = vertices
    setVertices([])
    setPreviewPoint(null)
    if (prev.length < 2) return
    const { currentPlanId, activeFixtureTypeId } = useUiStore.getState()
    if (!currentPlanId) return
    const { project, addLine, nextCreatedSeq } = useProjectStore.getState()
    const zonesOnPlan = project.zones.filter((z) => z.planId === currentPlanId)
    const line: LineFixture = {
      id: crypto.randomUUID(),
      planId: currentPlanId,
      zoneId: assignZoneForLine(prev, currentPlanId, zonesOnPlan),
      vertices: prev,
      fixtureTypeId: activeFixtureTypeId,
      createdSeq: nextCreatedSeq(),
    }
    addLine(line)
    // 放置黏性：不切換工具、不改選取，維持在 draw-line 供連續畫下一條同款線燈。
  }

  function cancel() {
    setVertices([])
    setPreviewPoint(null)
  }

  function retreatVertex() {
    setVertices((prev) => prev.slice(0, -1))
  }

  function onDoubleClick() {
    finish()
  }

  return { isDrawing, vertices, previewPoint, onPointerDown, onPointerMove, onDoubleClick, finish, cancel, retreatVertex }
}
