// 圖層順序最底層：底圖 <image>，1:1 對應世界座標（該樓層原始像素座標）。
import type { FloorPlan } from '../../domain/types'

export function BaseImageLayer({ plan }: { plan: FloorPlan }) {
  return <image href={plan.imageDataUrl} x={0} y={0} width={plan.imageNaturalW} height={plan.imageNaturalH} />
}
