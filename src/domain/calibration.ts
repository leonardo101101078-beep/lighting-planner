// 比例校準 — 純 TS，禁止 import React/zustand/任何框架。
// §2.1 衍生值：pxPerCm 為衍生值，不落地儲存，一律即時計算。
// §4.3#14 校準與驗證線；§4.3#15 翻拍圖 [估]。
import type { FloorPlan, Zone } from './types'
import { dist, shoelaceArea } from './geometry'
import { pingFromCm2 } from '../shared/format'

/** 樓層目前的 px/cm 比例；未校準（無 calibration 或 realLengthCm 非正）回 null。 */
export function pxPerCm(plan: FloorPlan): number | null {
  const calibration = plan.calibration
  if (!calibration || calibration.realLengthCm <= 0) return null
  return dist(calibration.p1, calibration.p2) / calibration.realLengthCm
}

export interface ZonePing {
  value: number | null
  estimated: boolean
  overridden: boolean
}

/**
 * 分區坪數：areaOverridePing 優先（overridden=true）；
 * 否則 shoelace 面積 ÷ pxPerCm² ÷ 33058（1坪=33058cm²）；未校準且未手填 → value=null。
 * estimated = plan.sourceGrade === 'photo'（翻拍圖 [估]，§4.3#15），與 overridden 各自獨立判斷。
 */
export function zonePing(zone: Zone, plan: FloorPlan): ZonePing {
  const estimated = plan.sourceGrade === 'photo'

  if (zone.areaOverridePing != null) {
    return { value: zone.areaOverridePing, estimated, overridden: true }
  }

  const ppc = pxPerCm(plan)
  if (ppc == null) return { value: null, estimated, overridden: false }

  const areaCm2 = shoelaceArea(zone.polygon) / (ppc * ppc)
  return { value: pingFromCm2(areaCm2), estimated, overridden: false }
}

export interface CalibrationVerification {
  deviationPct: number
  unreliable: boolean
}

/** 驗證線比對：既有 pxPerCm 與候選（第二次量測）pxPerCm 差異百分比，>5% 視為不可靠（§4.3#14）。 */
export function verifyCalibration(existing: number, candidate: number): CalibrationVerification {
  const deviationPct = existing === 0 ? 0 : (Math.abs(candidate - existing) / existing) * 100
  return { deviationPct, unreliable: deviationPct > 5 }
}
