// place-point 工具（§4.3#8,19,20）：click = addPoint，放完停留在放置模式（黏性）。
// 排除區放點提示一次；天花深度違規提示（不阻擋）。Esc/右鍵退出回 select 由 CanvasStage/useCanvasKeyboard 處理。
import type { PointerEvent as RPointerEvent } from 'react'
import { useProjectStore } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'
import { assignZone } from '../../domain/zoneAssign'
import type { LightPoint, XY } from '../../domain/types'

export function usePlacePoint() {
  const currentPlanId = useUiStore((s) => s.currentPlanId)
  const activeFixtureTypeId = useUiStore((s) => s.activeFixtureTypeId)
  const showToast = useUiStore((s) => s.showToast)
  const zones = useProjectStore((s) => s.project.zones)
  const fixtureLibrary = useProjectStore((s) => s.project.fixtureLibrary)
  const addPoint = useProjectStore((s) => s.addPoint)
  const nextCreatedSeq = useProjectStore((s) => s.nextCreatedSeq)

  function onPointerDown(e: RPointerEvent<SVGSVGElement>, worldPos: XY) {
    if (e.button !== 0 || !currentPlanId) return

    const zonesOnPlan = zones.filter((z) => z.planId === currentPlanId)
    const zoneId = assignZone(worldPos, currentPlanId, zonesOnPlan)

    const point: LightPoint = {
      id: crypto.randomUUID(),
      planId: currentPlanId,
      zoneId,
      x: worldPos.x,
      y: worldPos.y,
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
