// 迴路 domain 邏輯 — 純 TS，禁止 import React/zustand/任何框架。
// §4.3#16：迴路連線＝成員最近鄰排序折線（不用選取順序）；§2.1：迴路總功率公式。
import type { Circuit, Project, XY } from './types'
import { dist } from './geometry'
import { lineLengthCm } from './lineLength'
import { cmToM } from '../shared/format'

/**
 * 最近鄰排序：從第一個成員開始，每步貪婪選最近的未訪問者，直到全部訪問。
 * 回傳 members 陣列的索引順序（§4.3#16 明定連線用最近鄰排序、不用選取順序）。
 */
export function nearestNeighborOrder(members: XY[]): number[] {
  const n = members.length
  if (n === 0) return []
  const visited = new Array<boolean>(n).fill(false)
  const order: number[] = [0]
  visited[0] = true
  for (let step = 1; step < n; step++) {
    const last = members[order[order.length - 1]]
    let bestIdx = -1
    let bestDist = Infinity
    for (let i = 0; i < n; i++) {
      if (visited[i]) continue
      const d = dist(last, members[i])
      if (d < bestDist) {
        bestDist = d
        bestIdx = i
      }
    }
    order.push(bestIdx)
    visited[bestIdx] = true
  }
  return order
}

/** 迴路成員錨點：點取座標、線取首頂點（畫連線用）；成員 id 找不到（已刪除）回 null。 */
export function memberAnchor(memberId: string, project: Project): XY | null {
  const point = project.points.find((p) => p.id === memberId)
  if (point) return { x: point.x, y: point.y }
  const line = project.lines.find((l) => l.id === memberId)
  if (line && line.vertices.length > 0) return line.vertices[0]
  return null
}

/**
 * 迴路總功率（W）＝ Σ(成員點.fixture.watt) + Σ(成員線.fixture.watt/m × 實長m)（§2.1）。
 * 【規格未定義、自行決定】線未校準（實長算不出）時該線略過不計入功率——
 * 不當作 0（會低估但不報錯阻擋）也不讓整個迴路功率算不出來。
 * 成員 id 找不到（已刪除）或未指定型號一律忽略。
 */
export function circuitPower(circuit: Circuit, project: Project): number {
  const fixtureById = new Map(project.fixtureLibrary.map((f) => [f.id, f]))
  let total = 0
  for (const memberId of circuit.memberIds) {
    const point = project.points.find((p) => p.id === memberId)
    if (point) {
      const fixture = point.fixtureTypeId ? fixtureById.get(point.fixtureTypeId) : undefined
      if (fixture) total += fixture.watt
      continue
    }
    const line = project.lines.find((l) => l.id === memberId)
    if (line) {
      const fixture = line.fixtureTypeId ? fixtureById.get(line.fixtureTypeId) : undefined
      if (!fixture) continue
      const plan = project.plans.find((p) => p.id === line.planId)
      const lenCm = plan ? lineLengthCm(line, plan) : null
      if (lenCm == null) continue // 未校準線略過
      total += fixture.watt * cmToM(lenCm)
    }
    // 兩者都找不到 → 成員已刪除，忽略
  }
  return total
}
