// 線燈實長 — 純 TS，禁止 import React/zustand/任何框架。
// §2.1：折線長 ÷ pxPerCm；未校準顯示「未校準」。
import type { FloorPlan, LineFixture } from './types'
import { polylineLength } from './geometry'
import { pxPerCm } from './calibration'
import { cmToM } from '../shared/format'

/** 折線總實長（cm）；未校準回 null。 */
export function lineLengthCm(line: LineFixture, plan: FloorPlan): number | null {
  const ppc = pxPerCm(plan)
  if (ppc == null) return null
  return polylineLength(line.vertices) / ppc
}

/** 格式化實長顯示：'8.25m'／'[估]8.25m'／'未校準'。 */
export function formatLength(cm: number | null, estimated: boolean): string {
  if (cm == null) return '未校準'
  const m = cmToM(cm).toFixed(2)
  return estimated ? `[估]${m}m` : `${m}m`
}
