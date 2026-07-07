// 數量彙總引擎 — 三處一致的架構保證（設計書 §6.0）。
// 畫布右側統計、PPT builder、Excel builder 三者只准吃這裡的輸出，禁止各自遍歷 points 重算。
// 純函式，禁止 import React/zustand/匯出庫，只准 import 同目錄 domain 檔案。
import type { BuildQuantitySummary, QuantityRow, ZoneQty } from './summaryTypes'
import type { FixtureType, LineFixture, Project, Zone } from './types'
import { dist, polylineLength } from './geometry'

/** 品名（工作流規則 4.2）：有 holeMm 用嵌孔/瓦數，無則只用瓦數。 */
function buildDisplayName(fixture: FixtureType): string {
  const spec = fixture.holeMm != null ? `${fixture.holeMm}mm/${fixture.watt}w` : `${fixture.watt}w`
  return `${fixture.series} ${fixture.styleName} ${spec}`
}

/** 該樓層 pxPerCm（§2.1 衍生值）；未校準或校準資料無效回傳 null。 */
function pxPerCmOfPlan(project: Project, planId: string): number | null {
  const plan = project.plans.find((p) => p.id === planId)
  if (!plan?.calibration) return null
  const { p1, p2, realLengthCm } = plan.calibration
  if (realLengthCm <= 0) return null
  return dist(p1, p2) / realLengthCm
}

/** 單一 fixtureType × zone 群組的線狀資料。 */
interface LineGroup {
  zone: Zone
  lines: LineFixture[]
}

/** perZone 依 project.zones 陣列順序排序。 */
function sortByZoneOrder(project: Project, perZone: ZoneQty[]): ZoneQty[] {
  const indexById = new Map(project.zones.map((z, i) => [z.id, i]))
  return [...perZone].sort((a, b) => (indexById.get(a.zoneId) ?? 0) - (indexById.get(b.zoneId) ?? 0))
}

/** 空間歸屬備註：'客廳4、餐廳2'（zone 名稱空則用 code）。 */
function buildZoneNote(perZone: ZoneQty[]): string {
  return perZone.map((z) => `${z.zoneName || z.zoneCode}${z.qty}`).join('、')
}

export const buildQuantitySummary: BuildQuantitySummary = (project) => {
  const zoneById = new Map(project.zones.map((z) => [z.id, z]))
  const excludedZoneIds = new Set(project.zones.filter((z) => z.excluded).map((z) => z.id))

  const rows: QuantityRow[] = []

  for (const fixture of project.fixtureLibrary) {
    if (fixture.shape === 'line') {
      // 線狀：依 zone 收集所屬線段
      const groupByZone = new Map<string, LineGroup>()
      for (const line of project.lines) {
        if (line.fixtureTypeId !== fixture.id) continue
        if (line.zoneId == null) continue // 未分區元素不進彙總（validate 先擋）
        if (excludedZoneIds.has(line.zoneId)) continue
        const zone = zoneById.get(line.zoneId)
        if (!zone) continue
        let group = groupByZone.get(zone.id)
        if (!group) {
          group = { zone, lines: [] }
          groupByZone.set(zone.id, group)
        }
        group.lines.push(line)
      }
      if (groupByZone.size === 0) continue

      const perZone: ZoneQty[] = []
      let totalLengthM = 0
      let anyUncalibrated = false
      let totalSegments = 0
      for (const group of groupByZone.values()) {
        for (const line of group.lines) {
          const pxPerCm = pxPerCmOfPlan(project, line.planId)
          if (pxPerCm == null) {
            anyUncalibrated = true
            continue
          }
          totalLengthM += polylineLength(line.vertices) / pxPerCm / 100
        }
        totalSegments += group.lines.length
        perZone.push({
          zoneId: group.zone.id,
          zoneCode: group.zone.code,
          zoneName: group.zone.name,
          qty: group.lines.length, // 線狀此欄為該區段數（規格 summaryTypes 註解）
        })
      }

      const sortedPerZone = sortByZoneOrder(project, perZone)

      let totalQty: number
      let actualLengthM: number
      if (anyUncalibrated) {
        totalQty = NaN
        actualLengthM = NaN
      } else {
        actualLengthM = Math.round(totalLengthM * 100) / 100
        if (fixture.saleUnit === '包' && fixture.packLengthM) {
          totalQty = Math.ceil(totalLengthM / fixture.packLengthM)
        } else {
          // 【規格未定義、自行決定】非「包」銷售單位（式/只）的線狀燈具無整包進位規則，
          // 銷售數量改採段數（條數）；實長仍照算供備註使用。
          totalQty = totalSegments
        }
      }

      rows.push({
        fixtureTypeId: fixture.id,
        fixture,
        displayName: buildDisplayName(fixture),
        totalQty,
        saleUnit: fixture.saleUnit,
        unitPrice: fixture.unitPrice,
        notCharged: fixture.notCharged ?? false,
        perZone: sortedPerZone,
        zoneNote: buildZoneNote(sortedPerZone),
        actualLengthM,
      })
    } else {
      // 點狀 / 方形：以 project.points 為資料源（square 沿用點狀放置邏輯，同一顆一個座標）
      const perZone: ZoneQty[] = []
      let totalQty = 0
      for (const zone of project.zones) {
        if (excludedZoneIds.has(zone.id)) continue
        const qty = project.points.filter(
          (p) => !p.draft && p.fixtureTypeId === fixture.id && p.zoneId === zone.id,
        ).length
        if (qty === 0) continue
        perZone.push({ zoneId: zone.id, zoneCode: zone.code, zoneName: zone.name, qty })
        totalQty += qty
      }
      if (perZone.length === 0) continue

      const sortedPerZone = sortByZoneOrder(project, perZone)

      rows.push({
        fixtureTypeId: fixture.id,
        fixture,
        displayName: buildDisplayName(fixture),
        totalQty,
        saleUnit: fixture.saleUnit,
        unitPrice: fixture.unitPrice,
        notCharged: fixture.notCharged ?? false,
        perZone: sortedPerZone,
        zoneNote: buildZoneNote(sortedPerZone),
        actualLengthM: undefined,
      })
    }
  }

  return { rows }
}
