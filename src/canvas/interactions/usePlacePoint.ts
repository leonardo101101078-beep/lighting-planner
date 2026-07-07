// place-point 工具（§4.3#8,9,19,20）：click = addPoint，放完停留在放置模式（黏性）。
// 排除區放點提示一次；天花深度違規提示（不阻擋）。Esc/右鍵退出回 select 由 CanvasStage/useCanvasKeyboard 處理。
// 吸附（§4.3#9）：CanvasStage 只在 pointerdown 呼叫 placePoint、無 move 事件流可畫預覽輔助線，
// 規格未定義、自行決定：放置時吸附但不顯示預覽線（拖曳時另有 move 事件流，輔助線改由 useSelectDrag 顯示）。
import type { PointerEvent as RPointerEvent } from 'react'
import { useProjectStore } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'
import { assignZone } from '../../domain/zoneAssign'
import { snap } from './snapping'
import type { LightPoint, XY } from '../../domain/types'

export function usePlacePoint() {
  const currentPlanId = useUiStore((s) => s.currentPlanId)
  const activeFixtureTypeId = useUiStore((s) => s.activeFixtureTypeId)
  const showToast = useUiStore((s) => s.showToast)
  const viewports = useUiStore((s) => s.viewports)
  const zones = useProjectStore((s) => s.project.zones)
  const points = useProjectStore((s) => s.project.points)
  const fixtureLibrary = useProjectStore((s) => s.project.fixtureLibrary)
  const addPoint = useProjectStore((s) => s.addPoint)
  const nextCreatedSeq = useProjectStore((s) => s.nextCreatedSeq)

  function onPointerDown(e: RPointerEvent<SVGSVGElement>, worldPos: XY) {
    if (e.button !== 0 || !currentPlanId) return

    // 容差＝螢幕 8px 換世界值（8 * vp.w / svgRect.width）
    const vp = viewports[currentPlanId]
    const svgRect = e.currentTarget.getBoundingClientRect()
    const tolerance = vp && svgRect.width > 0 ? (8 * vp.w) / svgRect.width : 0
    const othersOnPlan = points.filter((p) => p.planId === currentPlanId).map((p) => ({ x: p.x, y: p.y }))
    const snappedPos = tolerance > 0 ? snap(worldPos, othersOnPlan, tolerance).pos : worldPos

    const zonesOnPlan = zones.filter((z) => z.planId === currentPlanId)
    const zoneId = assignZone(snappedPos, currentPlanId, zonesOnPlan)

    const point: LightPoint = {
      id: crypto.randomUUID(),
      planId: currentPlanId,
      zoneId,
      x: snappedPos.x,
      y: snappedPos.y,
      fixtureTypeId: activeFixtureTypeId,
      createdSeq: nextCreatedSeq(),
    }
    addPoint(point)

    const zone = zoneId ? zonesOnPlan.find((z) => z.id === zoneId) : undefined
    if (zone?.excluded) {
      showToast('warn', '此點位於排除區，匯出預設不列入')
    }

    const fixtureType = activeFixtureTypeId
      ? fixtureLibrary.find((f) => f.id === activeFixtureTypeId)
      : undefined
    if (zone?.ceilingDepthCm != null && fixtureType && fixtureType.minCeilingDepthCm > zone.ceilingDepthCm) {
      showToast('warn', `此燈需求天花深度 ${fixtureType.minCeilingDepthCm}cm 超過區深度 ${zone.ceilingDepthCm}cm`)
    }
  }

  return { onPointerDown }
}
