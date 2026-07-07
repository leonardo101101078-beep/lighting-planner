// 匯出前檢核（設計書 §6.0）。🔴 error 阻擋匯出，🟡 warn 提示確認後可繼續。
// 純函式，禁止 import React/zustand/匯出庫。
import type { ValidateForExport, ValidationIssue } from './summaryTypes'
import type { Project } from './types'
import { buildDisplayNumbers } from './numbering'

/** 同排間距檢查：Y 對齊容差＝該層 imageNaturalW 的 0.5%，間距 max/min > 1.15 判不均。
 *  【規格未定義、自行決定】0.5% 容差與 1.15 倍閾值。 */
const ALIGN_TOLERANCE_RATIO = 0.005
const SPACING_RATIO_THRESHOLD = 1.15
const MIN_ROW_SIZE = 3

function joinSerials(ids: string[], displayNo: Map<string, string>): string {
  return ids.map((id) => displayNo.get(id) ?? id).join('、')
}

/** 🔴 unzoned：zoneId 為 null 的非草稿點/線。 */
function checkUnzoned(project: Project, displayNo: Map<string, string>): ValidationIssue[] {
  const points = project.points.filter((p) => p.zoneId == null && !p.draft)
  const lines = project.lines.filter((l) => l.zoneId == null)
  const ids = [...points.map((p) => p.id), ...lines.map((l) => l.id)]
  if (ids.length === 0) return []
  return [
    {
      level: 'error',
      code: 'unzoned',
      message: `未分區點/線共 ${ids.length} 筆：${joinSerials(ids, displayNo)}`,
      elementIds: ids,
    },
  ]
}

/** 🔴 no-fixture：fixtureTypeId 為 null 的非草稿點/線。 */
function checkNoFixture(project: Project, displayNo: Map<string, string>): ValidationIssue[] {
  const points = project.points.filter((p) => p.fixtureTypeId == null && !p.draft)
  const lines = project.lines.filter((l) => l.fixtureTypeId == null)
  const ids = [...points.map((p) => p.id), ...lines.map((l) => l.id)]
  if (ids.length === 0) return []
  return [
    {
      level: 'error',
      code: 'no-fixture',
      message: `未指定型號的點/線共 ${ids.length} 筆：${joinSerials(ids, displayNo)}`,
      elementIds: ids,
    },
  ]
}

/** 🟡 excluded-has-points：各排除區含點數。 */
function checkExcludedHasPoints(project: Project, displayNo: Map<string, string>): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  for (const zone of project.zones) {
    if (!zone.excluded) continue
    const points = project.points.filter((p) => p.zoneId === zone.id)
    if (points.length === 0) continue
    const ids = points.map((p) => p.id)
    issues.push({
      level: 'warn',
      code: 'excluded-has-points',
      message: `排除區「${zone.name || zone.code}」含 ${ids.length} 點，確認不列入匯出：${joinSerials(ids, displayNo)}`,
      elementIds: ids,
    })
  }
  return issues
}

/** 🟡 line-uncalibrated：某層有線燈但該層無 calibration。 */
function checkLineUncalibrated(project: Project): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  for (const plan of project.plans) {
    if (plan.calibration) continue
    const lines = project.lines.filter((l) => l.planId === plan.id)
    if (lines.length === 0) continue
    issues.push({
      level: 'warn',
      code: 'line-uncalibrated',
      message: `樓層「${plan.name}」有 ${lines.length} 條線燈但尚未校準，實長無法計算`,
      elementIds: lines.map((l) => l.id),
    })
  }
  return issues
}

/** 🟡 depth-violation：點所在 zone.ceilingDepthCm 已填且 fixture.minCeilingDepthCm 超標。 */
function checkDepthViolation(project: Project, displayNo: Map<string, string>): ValidationIssue[] {
  const zoneById = new Map(project.zones.map((z) => [z.id, z]))
  const fixtureById = new Map(project.fixtureLibrary.map((f) => [f.id, f]))

  const details: string[] = []
  const ids: string[] = []
  for (const point of project.points) {
    if (point.draft) continue
    if (point.zoneId == null || point.fixtureTypeId == null) continue
    const zone = zoneById.get(point.zoneId)
    const fixture = fixtureById.get(point.fixtureTypeId)
    if (!zone || zone.ceilingDepthCm == null || !fixture) continue
    if (fixture.minCeilingDepthCm > zone.ceilingDepthCm) {
      ids.push(point.id)
      const no = displayNo.get(point.id) ?? point.id
      details.push(`${no}(需求${fixture.minCeilingDepthCm}cm/區僅${zone.ceilingDepthCm}cm)`)
    }
  }
  if (ids.length === 0) return []
  return [
    {
      level: 'warn',
      code: 'depth-violation',
      message: `天花深度不足共 ${ids.length} 點：${details.join('、')}`,
      elementIds: ids,
    },
  ]
}

interface AxisPoint {
  id: string
  primary: number   // 判斷是否同排/同列的軸（Y 或 X）
  secondary: number // 排內排序＋算間距的軸（X 或 Y）
}

/** 依 primary 軸做連續分群（容差內視為同排/同列）。 */
function clusterByPrimaryAxis(points: AxisPoint[], tolerance: number): AxisPoint[][] {
  const sorted = [...points].sort((a, b) => a.primary - b.primary)
  const clusters: AxisPoint[][] = []
  let current: AxisPoint[] = []
  let anchor = 0
  for (const p of sorted) {
    if (current.length === 0 || Math.abs(p.primary - anchor) <= tolerance) {
      current.push(p)
      if (current.length === 1) anchor = p.primary
    } else {
      clusters.push(current)
      current = [p]
      anchor = p.primary
    }
  }
  if (current.length > 0) clusters.push(current)
  return clusters
}

/** 群內間距 max/min 比值；成員需先依 secondary 軸排序。 */
function spacingRatio(cluster: AxisPoint[]): number | null {
  const sorted = [...cluster].sort((a, b) => a.secondary - b.secondary)
  const gaps: number[] = []
  for (let i = 1; i < sorted.length; i++) {
    gaps.push(sorted[i].secondary - sorted[i - 1].secondary)
  }
  const min = Math.min(...gaps)
  const max = Math.max(...gaps)
  if (min <= 0) return null // 重疊座標視為無法判斷，略過
  return max / min
}

/** 🟡 uneven-spacing：同區同款、Y 或 X 對齊且 ≥3 顆成一排，相鄰間距 max/min > 1.15。 */
function checkUnevenSpacing(project: Project, displayNo: Map<string, string>): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const planById = new Map(project.plans.map((p) => [p.id, p]))

  // 依「樓層＋分區＋款式」分群
  const groups = new Map<string, AxisPoint[]>()
  for (const point of project.points) {
    if (point.draft || point.zoneId == null || point.fixtureTypeId == null) continue
    const key = `${point.planId}|${point.zoneId}|${point.fixtureTypeId}`
    const list = groups.get(key)
    const axisPoint = { id: point.id, primary: point.y, secondary: point.x }
    if (list) list.push(axisPoint)
    else groups.set(key, [axisPoint])
  }

  for (const [key, points] of groups) {
    if (points.length < MIN_ROW_SIZE) continue
    const [planId] = key.split('|')
    const plan = planById.get(planId)
    if (!plan) continue
    const tolerance = plan.imageNaturalW * ALIGN_TOLERANCE_RATIO

    // Y 對齊成排（primary=y, secondary=x）
    for (const cluster of clusterByPrimaryAxis(points, tolerance)) {
      if (cluster.length < MIN_ROW_SIZE) continue
      const ratio = spacingRatio(cluster)
      if (ratio != null && ratio > SPACING_RATIO_THRESHOLD) {
        const ids = cluster.map((c) => c.id)
        issues.push({
          level: 'warn',
          code: 'uneven-spacing',
          message: `同排（橫向對齊）間距不均：${joinSerials(ids, displayNo)}`,
          elementIds: ids,
        })
      }
    }

    // X 對齊成列（primary=x, secondary=y）
    const swapped: AxisPoint[] = points.map((p) => ({ id: p.id, primary: p.secondary, secondary: p.primary }))
    for (const cluster of clusterByPrimaryAxis(swapped, tolerance)) {
      if (cluster.length < MIN_ROW_SIZE) continue
      const ratio = spacingRatio(cluster)
      if (ratio != null && ratio > SPACING_RATIO_THRESHOLD) {
        const ids = cluster.map((c) => c.id)
        issues.push({
          level: 'warn',
          code: 'uneven-spacing',
          message: `同排（縱向對齊）間距不均：${joinSerials(ids, displayNo)}`,
          elementIds: ids,
        })
      }
    }
  }

  return issues
}

export const validateForExport: ValidateForExport = (project) => {
  const displayNo = buildDisplayNumbers(project)
  return [
    ...checkUnzoned(project, displayNo),
    ...checkNoFixture(project, displayNo),
    ...checkExcludedHasPoints(project, displayNo),
    ...checkLineUncalibrated(project),
    ...checkDepthViolation(project, displayNo),
    ...checkUnevenSpacing(project, displayNo),
  ]
}
