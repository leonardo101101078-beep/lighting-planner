// 資料模型 — 照《燈光點位規劃工具-MVP設計.md》§2 逐字實作，欄位名禁止改名。
// 座標鐵律：所有幾何座標一律存該樓層底圖的原始像素座標（原點=圖左上，float）。
// viewport 屬 UI 狀態、不持久化。重新校準比例不動任何點位座標。

export type XY = { x: number; y: number }

export interface Project {
  schemaVersion: number            // 從 1 開始；匯入時走 migrations 表
  id: string                       // crypto.randomUUID()
  meta: ProjectMeta
  plans: FloorPlan[]               // 多樓層：每層一張底圖
  fixtureLibrary: FixtureType[]
  zones: Zone[]
  points: LightPoint[]
  lines: LineFixture[]
  circuits: Circuit[]
  annotations: TextAnnotation[]
  extraItems: ExtraItem[]          // 遙控器/優惠負扣/追加客製等非點位報價列
  exportSnapshots: ExportSnapshot[] // 變更摘要 diff 基準
}

export interface ProjectMeta {
  customerName: string             // 封面「姓名」；檔名用
  handler: string                  // 承辦人
  companyName: string              // 常數 '康寶結構化佈線有限公司'
  versionN: number                 // 「燈材方案N版」；匯出對話框預設上次+1、可改
  deliveryDateISO: string          // 檔名日期 = 當次交付日期
  basicRequirements: string[]      // 需求總覽頁「基本需求」條列
  proposalPoints: string[]         // 「方案建議」條列
  budget?: string
  controlNeed?: string             // 遙控調色 / 開關切色 / 不需調色
  quoteValidDays?: number
  recipient?: { name: string; address: string; phone: string }  // 報價單收件資訊
}

export interface FloorPlan {
  id: string
  name: string                     // '2F' / '3F' / '全區'
  imageDataUrl: string             // 匯入時已降採樣
  imageNaturalW: number
  imageNaturalH: number
  fileName: string
  sourceGrade: 'cad' | 'photo'     // 翻拍照 → 坪數/實長自動掛 [估]
  calibration?: { p1: XY; p2: XY; realLengthCm: number }  // pxPerCm 為衍生值，不落地
}

export interface Zone {
  id: string
  planId: string
  code: string                     // 'A' 或 '2-1'（多樓層格式）
  name: string                     // '玄關+客廳'
  polygon: XY[]                    // 矩形也存四點，統一一種幾何
  ceilingDepthCm?: number          // 深度硬條件：放 minCeilingDepthCm 超標的燈時警告（不阻擋）
  areaOverridePing?: number        // 手填優先於多邊形自算
  excluded: boolean                // 排除區：可放點、預設不進匯出，匯出對話框列出讓人確認
  color: string                    // 半透明色塊
}

export interface FixtureType {
  id: string
  shape: 'point' | 'line' | 'square'
  series: string                   // '輕智能系列' / '防眩嵌燈' …
  styleName: string                // '高亮透鏡A款' / '深杯可調角款' …
  holeMm?: number                  // 點狀用（嵌孔）
  watt: number                     // 點狀 = 每只；線狀 = 每米
  lumen: number                    // 同上。TODO: 待萊廷提供實際值
  beamAngle?: number
  beamType?: '集中型' | '擴散型' | '聚光型'   // PPT 產品卡必註明
  colorControl: '遙控調色' | '開關切色' | '固定色溫'
  minCeilingDepthCm: number
  dotColor: string                 // 圖上圓點色 = PPT 卡色標色（同一值，保證一致）
  imageDataUrl?: string
  saleUnit: '只' | '包' | '式'
  packLengthM?: number             // 線狀：10（燈帶整包 10m）
  unitPrice?: number               // 選填單價：填了→編譯進 PPT+Excel 兩處；不填→兩處留空
  notCharged?: boolean             // 自購品項：圖照放、卡片照顯示、不進報價金額
}

export interface LightPoint {
  id: string                       // uuid，永不變；跨版本追蹤一律用它
  planId: string
  zoneId: string | null            // null = 未分區桶
  x: number
  y: number
  fixtureTypeId: string | null     // null = 未指定型號
  note?: string
  draft?: { confidence: '高' | '中' | '低'; reason?: string; desc?: string }  // AI 草稿；轉正式後刪除
  zoneIdLocked?: boolean           // 手動指定歸區，拖曳不重判
  createdSeq: number               // 全案遞增，序號排序用
}

export interface LineFixture {
  id: string
  planId: string
  zoneId: string | null
  vertices: XY[]                   // 折線
  fixtureTypeId: string | null
  note?: string
  createdSeq: number
}

export interface Circuit {
  id: string
  name: string
  color: string
  memberIds: string[]              // 成員可為 point 或 line 的 id
}

export interface TextAnnotation { id: string; planId: string; x: number; y: number; text: string; fontSize: number; color: string }

export interface ExtraItem {       // qty 可負（成交後扣除列）
  id: string; name: string; qty: number; unit: string; unitPrice?: number; note?: string
}

export interface ExportSnapshot {
  versionN: number
  dateISO: string
  points: { id: string; zoneId: string | null; x: number; y: number; fixtureTypeId: string | null }[]
  lines:  { id: string; zoneId: string | null; fixtureTypeId: string | null; lengthCm: number }[]
}

export const COMPANY_NAME = '康寶結構化佈線有限公司'
export const CURRENT_SCHEMA_VERSION = 1
