// 數量彙總／檢核 輸出契約 — Fable 鎖定（P2 Wave 0）。
// summary.ts 與 validate.ts 必須實作本檔簽名；Excel/PPT builder 與統計面板只准吃這些輸出，
// 禁止各自遍歷 points 重算（設計書 §6.0 三處一致的架構保證）。

import type { FixtureType, Project } from './types'

// ---------- buildQuantitySummary ----------

export interface ZoneQty {
  zoneId: string
  zoneCode: string
  zoneName: string     // 空字串則顯示用 code
  qty: number          // 點狀=顆數；線狀=該區實長進位前「條數」不適用 → 線狀此欄為該區段數
}

export interface QuantityRow {
  fixtureTypeId: string
  fixture: FixtureType
  /** 品名（工作流規則 4.2）：`{series} {styleName} {holeMm}mm/{watt}w`；無 holeMm 則 `{series} {styleName} {watt}w` */
  displayName: string
  /** 銷售數量：點狀=顆數；線狀=實長加總後進位到銷售單位（燈帶 8.25m → 1 包）。未校準的線狀=NaN（validate 會擋） */
  totalQty: number
  saleUnit: string
  unitPrice?: number         // fixture.unitPrice 原樣帶出；undefined = 兩處留空
  notCharged: boolean
  perZone: ZoneQty[]         // 只含非排除區；備註用
  /** 空間歸屬備註：'客廳4、餐廳2'（zone 名稱 fallback code；線狀為段數） */
  zoneNote: string
  /** 線狀專用：實長合計（m），備註「實長8.25m」用；點狀 undefined */
  actualLengthM?: number
}

export interface QuantitySummary {
  /** 排除 excluded 區內與 draft 草稿元素後的彙總；含 notCharged 列（旗標區分） */
  rows: QuantityRow[]
}

export type BuildQuantitySummary = (project: Project) => QuantitySummary

// ---------- validateForExport（設計書 §6.0 檢核清單） ----------

export type IssueLevel = 'error' | 'warn'   // error=🔴 阻擋匯出；warn=🟡 提示確認

export type IssueCode =
  | 'unzoned'            // 🔴 存在未分區點/線（列清單）
  | 'no-fixture'         // 🔴 存在未指定型號的點/線
  | 'excluded-has-points'// 🟡 排除區含 N 點（列出）
  | 'line-uncalibrated'  // 🟡 有線燈但該樓層未校準
  | 'depth-violation'    // 🟡 天花深度違規點清單
  | 'uneven-spacing'     // 🟡 同排間距不均的排

export interface ValidationIssue {
  level: IssueLevel
  code: IssueCode
  message: string        // 繁體中文、含數量與序號清單
  elementIds: string[]   // 相關點/線/區 id（可空）
}

export type ValidateForExport = (project: Project) => ValidationIssue[]
