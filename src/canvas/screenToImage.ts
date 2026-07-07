// 螢幕座標 → 世界座標（該樓層底圖原始像素座標）唯一換算點。
// §4.1 鎖死公式，禁止另闢算法或另行快取換算結果（避免累積誤差）。
import type { XY } from '../domain/types'

export function screenToWorld(svg: SVGSVGElement, clientX: number, clientY: number): XY {
  const ctm = svg.getScreenCTM()
  if (!ctm) return { x: 0, y: 0 }
  const pt = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse())
  return { x: pt.x, y: pt.y }
}
