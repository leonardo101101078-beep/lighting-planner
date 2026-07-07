// 流明統計 — 純 TS，禁止 import React/zustand/任何框架。
// §8.2：達成率 = 區內Σ流明 ÷ (坪數 × 標準值)，全為業界參考值，UI 一律標「參考值」。
import type { Project, Zone } from './types'
import { zonePing } from './calibration'
import { lineLengthCm } from './lineLength'
import { cmToM } from '../shared/format'
import { standardForZoneName, type MatchedStandard } from '../data/lumenStandards'

/** 區內總流明：非草稿點 Σ fixture.lumen ＋ 線 Σ(lumen/m × 實長m)（未校準的線略過）。 */
export function zoneLumen(zone: Zone, project: Project): number {
  const fixtureById = new Map(project.fixtureLibrary.map((f) => [f.id, f]))
  const plan = project.plans.find((p) => p.id === zone.planId) ?? null

  let lumen = 0

  for (const point of project.points) {
    if (point.zoneId !== zone.id || point.draft) continue
    const fixture = point.fixtureTypeId ? fixtureById.get(point.fixtureTypeId) : undefined
    if (fixture) lumen += fixture.lumen
  }

  for (const line of project.lines) {
    if (line.zoneId !== zone.id) continue
    const fixture = line.fixtureTypeId ? fixtureById.get(line.fixtureTypeId) : undefined
    if (!fixture || !plan) continue
    const lenCm = lineLengthCm(line, plan)
    if (lenCm == null) continue // 未校準的線略過
    lumen += fixture.lumen * cmToM(lenCm)
  }

  return lumen
}

export interface ZoneAchievement {
  lumen: number
  ping: number | null
  standard: MatchedStandard | null
  pct: number | null
}

/**
 * 區達成率：pct = 區流明 ÷ (坪數 × 每坪標準) × 100。
 * ping 為 null（未校準）或 standard 為 null（房型未對應）→ pct 一律 null。
 * 【規格未定義、自行決定】ping <= 0（如手填 0 坪）視同無法計算，pct 亦回 null，避免除以 0。
 */
export function zoneAchievement(zone: Zone, project: Project): ZoneAchievement {
  const lumen = zoneLumen(zone, project)
  const plan = project.plans.find((p) => p.id === zone.planId) ?? null
  const ping = plan ? zonePing(zone, plan).value : null
  const standard = standardForZoneName(zone.name)

  const pct =
    ping != null && ping > 0 && standard != null ? (lumen / (ping * standard.lmPerPing)) * 100 : null

  return { lumen, ping, standard, pct }
}

export interface ProjectTotals {
  totalPoints: number
  totalPing: number | null
  totalWatt: number
  totalLumen: number
}

/**
 * 全案總覽（BottomBar §5）：坪數為已校準分區的已知和（未校準分區略過，全數未知→null）；
 * 瓦數／流明口徑比照 zoneLumen（非草稿點、未校準的線略過），跨全部樓層加總。
 */
export function projectTotals(project: Project): ProjectTotals {
  const fixtureById = new Map(project.fixtureLibrary.map((f) => [f.id, f]))
  const planById = new Map(project.plans.map((p) => [p.id, p]))

  const totalPoints = project.points.length

  let totalPing: number | null = null
  for (const zone of project.zones) {
    const plan = planById.get(zone.planId)
    const ping = plan ? zonePing(zone, plan).value : null
    if (ping == null) continue
    totalPing = (totalPing ?? 0) + ping
  }

  let totalWatt = 0
  let totalLumen = 0

  for (const point of project.points) {
    if (point.draft) continue
    const fixture = point.fixtureTypeId ? fixtureById.get(point.fixtureTypeId) : undefined
    if (!fixture) continue
    totalWatt += fixture.watt
    totalLumen += fixture.lumen
  }

  for (const line of project.lines) {
    const fixture = line.fixtureTypeId ? fixtureById.get(line.fixtureTypeId) : undefined
    const plan = planById.get(line.planId)
    if (!fixture || !plan) continue
    const lenCm = lineLengthCm(line, plan)
    if (lenCm == null) continue // 未校準的線略過
    const lenM = cmToM(lenCm)
    totalWatt += fixture.watt * lenM
    totalLumen += fixture.lumen * lenM
  }

  return { totalPoints, totalPing, totalWatt, totalLumen }
}
