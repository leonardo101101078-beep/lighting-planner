// 顯示序號，見設計書 §2.1「顯示序號」。純函式，每次重算，不快取。
import type { Project } from './types'

/** 未分區桶前綴（規格未定義，選最簡做法：'未'） */
const UNASSIGNED_PREFIX = '未'

/**
 * 依 zone 分組，區內點與線合併按 createdSeq 排序，
 * 序號 = zone.code + '-' + 順位（補零兩位）；zoneId 為 null 走未分區桶（'未-01'）。
 */
export function buildDisplayNumbers(project: Project): Map<string, string> {
  const zoneCodeById = new Map(project.zones.map((z) => [z.id, z.code]))

  type Elem = { id: string; zoneId: string | null; createdSeq: number }
  const elements: Elem[] = [
    ...project.points.map((p) => ({ id: p.id, zoneId: p.zoneId, createdSeq: p.createdSeq })),
    ...project.lines.map((l) => ({ id: l.id, zoneId: l.zoneId, createdSeq: l.createdSeq })),
  ]

  // 依 zoneId 分組（null 也是一組：未分區桶）
  const groups = new Map<string | null, Elem[]>()
  for (const el of elements) {
    const list = groups.get(el.zoneId)
    if (list) list.push(el)
    else groups.set(el.zoneId, [el])
  }

  const result = new Map<string, string>()
  for (const [zoneId, list] of groups) {
    const prefix = zoneId === null ? UNASSIGNED_PREFIX : (zoneCodeById.get(zoneId) ?? UNASSIGNED_PREFIX)
    const sorted = [...list].sort((a, b) => a.createdSeq - b.createdSeq)
    sorted.forEach((el, index) => {
      const rank = String(index + 1).padStart(2, '0')
      result.set(el.id, `${prefix}-${rank}`)
    })
  }
  return result
}
