// 歸區邏輯，見設計書 §2.1「點/線歸區」。
import type { XY, Zone } from './types'
import { pointInPolygon } from './geometry'

/**
 * 依座標判斷所屬分區。
 * 只考慮同 planId 的 zones；重疊命中多個時取 zones 陣列中較後者；都沒中回 null。
 */
export function assignZone(pos: XY, planId: string, zones: Zone[]): string | null {
  let matched: string | null = null
  for (const zone of zones) {
    if (zone.planId !== planId) continue
    if (pointInPolygon(pos, zone.polygon)) {
      matched = zone.id
    }
  }
  return matched
}

/** 線燈歸區：取折線首頂點套用 assignZone。 */
export function assignZoneForLine(vertices: XY[], planId: string, zones: Zone[]): string | null {
  if (vertices.length === 0) return null
  return assignZone(vertices[0], planId, zones)
}
