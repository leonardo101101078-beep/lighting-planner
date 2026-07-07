// 報價單列版面常數 — 逐照《燈光點位規劃工具-MVP設計.md》§6.3。
// 純常數檔，不 import exceljs（型別由 quoteBuilder.ts 動態載入後自行套用）。

/** 欄寬（exceljs column.width，對應 A~H）。 */
export const COLUMN_WIDTHS: readonly number[] = [6, 40, 8, 8, 12, 12, 10, 30]

/** 表頭列文字（A~H，順序固定）。 */
export const HEADER_ROW: readonly string[] = [
  '編號', '品項', '數量', '單位', '單價(未稅)', '小計', '牌價', '備註',
]

/** 標題文字與字級（r1「簡易報價表」）。 */
export const TITLE_TEXT = '簡易報價表'
export const TITLE_FONT_SIZE = 16

/** 表頭樣式：灰底、粗體。 */
export const HEADER_FILL_ARGB = 'FFD9D9D9'
export const HEADER_FONT_BOLD = true

/** 全表細框線樣式（thin、黑色）。 */
export const THIN_BORDER = { style: 'thin', color: { argb: 'FF000000' } } as const

/** 黃底 highlight 樣式（保留常數，本階段用於：無）。 */
export const HIGHLIGHT_FILL_ARGB = 'FFFFFF00'
