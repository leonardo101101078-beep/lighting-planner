// 吸附純函式（設計書 §4.3#9）：snap(pos, others) => { pos, guides[] }。
// 純函式，不 import store/DOM。容差由呼叫端算好（螢幕 8px 換世界值）傳入。
// MVP 只做兩種：①與既有點 X 或 Y 對齊 ②與最近兩顆共線點等距。不做通用 smart guides。
import type { XY } from '../../domain/types'
import { dist } from '../../domain/geometry'

export interface SnapGuide {
  kind: 'align-x' | 'align-y' | 'equidistant'
  from: XY
  to: XY
  label?: string // 等距間距 px 值（呼叫端可覆寫成 cm 顯示）
}

export function snap(pos: XY, others: XY[], tolerance: number): { pos: XY; guides: SnapGuide[] } {
  const guides: SnapGuide[] = []

  // ①軸對齊：x、y 各自獨立找容差內最近的點
  let bestXDelta = tolerance
  let bestXFrom: XY | null = null
  let bestYDelta = tolerance
  let bestYFrom: XY | null = null

  for (const o of others) {
    const dx = Math.abs(o.x - pos.x)
    if (dx <= bestXDelta) {
      bestXDelta = dx
      bestXFrom = o
    }
    const dy = Math.abs(o.y - pos.y)
    if (dy <= bestYDelta) {
      bestYDelta = dy
      bestYFrom = o
    }
  }

  const axisPos: XY = {
    x: bestXFrom ? bestXFrom.x : pos.x,
    y: bestYFrom ? bestYFrom.y : pos.y,
  }
  if (bestXFrom) guides.push({ kind: 'align-x', from: bestXFrom, to: axisPos })
  if (bestYFrom) guides.push({ kind: 'align-y', from: bestYFrom, to: axisPos })

  // ②等距：軸對齊優先合成，等距其次——用軸對齊後的位置去找共線延伸點
  const equidistant = findEquidistantSnap(axisPos, others, tolerance)
  if (equidistant) {
    guides.push(equidistant.guide)
    return { pos: equidistant.pos, guides }
  }

  return { pos: axisPos, guides }
}

/** 找與 pos 最近的兩顆共線點，若 pos 落在延伸等距位置 ±tolerance 內則回傳吸附結果 */
function findEquidistantSnap(
  pos: XY,
  others: XY[],
  tolerance: number,
): { pos: XY; guide: SnapGuide } | null {
  let best: { p2: XY; ext: XY; distToExt: number; spacing: number } | null = null

  for (const p1 of others) {
    for (const p2 of others) {
      if (p1 === p2) continue
      const dx = p2.x - p1.x
      const dy = p2.y - p1.y
      const lineLenSq = dx * dx + dy * dy
      if (lineLenSq < 1e-6) continue // 兩點重合，跳過

      const lineLen = Math.sqrt(lineLenSq)
      // pos 到直線 p1-p2 的垂距
      const perpDist = Math.abs(dx * (pos.y - p1.y) - dy * (pos.x - p1.x)) / lineLen
      if (perpDist > tolerance) continue

      // 延伸等距位置：p2 + (p2 - p1)
      const ext: XY = { x: p2.x + dx, y: p2.y + dy }
      const distToExt = dist(pos, ext)
      if (distToExt > tolerance) continue

      if (!best || distToExt < best.distToExt) {
        best = { p2, ext, distToExt, spacing: lineLen }
      }
    }
  }

  if (!best) return null
  return {
    pos: best.ext,
    guide: {
      kind: 'equidistant',
      from: best.p2,
      to: best.ext,
      label: `${Math.round(best.spacing)}px`,
    },
  }
}
