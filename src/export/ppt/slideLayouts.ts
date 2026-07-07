// PPTX 版型 B 版面座標常數 — 逐照《燈光點位規劃工具-MVP設計.md》§6.2 表格，單位吋。
// 純常數檔，不 import pptxgenjs（型別由 pptBuilder.ts 動態載入後自行套用）。

/** 16:9 版面（吋）。 */
export const SLIDE_W = 13.33
export const SLIDE_H = 7.5

/** 全部文字字型（Mac 開啟有 fallback，README 註明）。 */
export const FONT_FACE = '微軟正黑體'

/** 封面：米黃橫幅＋姓名＋副標＋右下三行。 */
export const COVER = {
  bannerX: 0,
  bannerY: 2.5,
  bannerW: SLIDE_W,
  bannerH: 2.2,
  bannerColor: 'F5EBDC',
  nameFontSize: 44,
  nameY: 2.7,
  nameH: 0.8,
  subtitleText: '住宅案-材料評估',
  subtitleFontSize: 32,
  subtitleY: 3.6,
  subtitleH: 0.6,
  footerX: 9.0,
  footerY: 6.9,
  footerW: 4.0,
  footerH: 0.5,
  footerFontSize: 10,
} as const

/** 需求總覽頁：標題＋左原圖（不含點）＋右基本需求／方案建議條列。 */
export const OVERVIEW = {
  titleText: '需求總覽',
  titleX: 0.4,
  titleY: 0.3,
  titleFontSize: 20,
  imageX: 0.4,
  imageY: 1.0,
  imageMaxW: 6.2,
  imageMaxH: 6.0,
  textX: 7.0,
  textY: 1.0,
  textW: 5.9,
  headingFontSize: 16,
  bodyFontSize: 12,
  basicRequirementsHeading: '基本需求：',
  proposalPointsHeading: '方案建議：',
  gapAfterBasic: 0.3,
} as const

/** 純原圖頁（多樓層，非首層）：標題 = plan.name，全頁置中原圖。 */
export const PLAN_IMAGE_PAGE = {
  titleX: 0.4,
  titleY: 0.3,
  titleFontSize: 20,
  imageX: 0.4,
  imageY: 1.0,
  imageMaxW: SLIDE_W - 0.8,
  imageMaxH: SLIDE_H - 1.3,
} as const

/** 每區一頁：標題＋左分區截圖＋右卡片欄（每頁最多 4 卡）。 */
export const ZONE_PAGE = {
  titleX: 0.3,
  titleY: 0.3,
  titleFontSize: 20,
  imageX: 0.3,
  imageY: 1.0,
  imageMaxW: 7.6,
  imageMaxH: 6.2,
  cardX: 8.1,
  cardW: 4.9,
  firstCardY: 1.0,
  cardH: 1.45,
  cardGap: 0.15,
  maxCardsPerPage: 4,
  subtotalX: 8.1,
  subtotalY: 0.3,
  subtotalW: 4.9,
  subtotalFontSize: 14,
  line1FontSize: 13,
  line2FontSize: 10.5,
  line3FontSize: 10.5,
  line4FontSize: 10.5,
  line5FontSize: 9,
  line5Color: '999999',
  nameFontSizeSmall: 11,       // 品名 >20 字降級字級
  nameMaxCharsSmall: 20,
  nameMaxCharsTruncate: 28,    // >28 字截斷加「…」
  highlightColor: 'FFF200',    // 「遙控調色」黃底
} as const

/** 數量彙總頁：表格 品名｜總數｜各區分佈。 */
export const SUMMARY_TABLE = {
  titleText: '數量彙總',
  titleX: 0.4,
  titleY: 0.3,
  titleFontSize: 20,
  tableX: 0.4,
  tableY: 1.0,
  tableW: SLIDE_W - 0.8,
  fontSize: 11,
  headerFill: 'D9D9D9',
  headers: ['品名', '總數', '各區分佈'] as const,
  colW: [5.5, 1.8, (SLIDE_W - 0.8) - 5.5 - 1.8] as number[],
} as const
