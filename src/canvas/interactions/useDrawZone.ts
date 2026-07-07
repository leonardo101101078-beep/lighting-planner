// draw-zone 工具（§4.3#6）：click 加頂點、游標跟隨預覽段、雙擊或 Enter 結束（≥3 頂點才成立）、
// Esc 取消、Backspace 退頂點、Shift 鎖 0/45/90° 對上一頂點。
// 完成後 addZone（code 取下一個未用字母、color 從色輪取下一色）並選中該區，回 select 讓右欄改名。
import { useState } from 'react'
import type { PointerEvent as RPointerEvent } from 'react'
import { useProjectStore } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'
import type { Zone, XY } from '../../domain/types'

// 規格未定義、自行決定：色輪，一組可互相分辨的半透明友善色，依現有分區數量輪替取色。
const ZONE_COLOR_WHEEL = ['#4C9F70', '#4C7CAF', '#C08A3E', '#9B59B6', '#C9A86A', '#4FA8A0', '#C0567A', '#7C8B4A']

function nextZoneCode(existing: Zone[]): string {
  const used = new Set(existing.map((z) => z.code))
  for (let i = 0; i < 26; i++) {
    const letter = String.fromCharCode(65 + i)
    if (!used.has(letter)) return letter
  }
  // 規格未定義、自行決定：超過 26 區的罕見情況，退回 A1、A2…
  let n = 1
  while (used.has(`A${n}`)) n++
  return `A${n}`
}

/** Shift 鎖定：以 45° 為步進，鎖定角度後投影到該射線上。 */
function snapAngle(from: XY, to: XY): XY {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const distance = Math.hypot(dx, dy)
  if (distance === 0) return to
  const step = Math.PI / 4
  const angle = Math.round(Math.atan2(dy, dx) / step) * step
  return { x: from.x + Math.cos(angle) * distance, y: from.y + Math.sin(angle) * distance }
}

export function useDrawZone() {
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
    // 副作用不可放進 setState updater（StrictMode 會執行兩次 → 重複建區）
    const prev = vertices
    setVertices([])
    setPreviewPoint(null)
    if (prev.length < 3) return
    const { currentPlanId } = useUiStore.getState()
    if (!currentPlanId) return
    const { project, addZone } = useProjectStore.getState()
    const zonesOnPlan = project.zones.filter((z) => z.planId === currentPlanId)
    const zone: Zone = {
      id: crypto.randomUUID(),
      planId: currentPlanId,
      code: nextZoneCode(zonesOnPlan),
      name: '',
      polygon: prev,
      excluded: false,
      color: ZONE_COLOR_WHEEL[zonesOnPlan.length % ZONE_COLOR_WHEEL.length],
    }
    addZone(zone)
    useUiStore.getState().setSelection(new Set([zone.id]))
    useUiStore.getState().setTool('select')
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
