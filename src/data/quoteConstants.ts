// 報價單固定文案 — 逐字照抄《AI工作流規則-PPT與報價.md》4.1／4.3／4.4，禁止改寫用詞。
// 只放常數，不含任何 exceljs / 版面邏輯（版面在 export/excel/quoteLayout.ts、quoteBuilder.ts）。

/** 運費固定四列（規則 4.1）：品項文字＋各列備註。只有第 2 列（1m 以上材積費）有固定備註。 */
export interface FreightLine {
  text: string
  note?: string
}

export const FREIGHT_LINES: readonly FreightLine[] = [
  { text: '運費 :基本運費(未稅3000免運) : 郵局' },
  { text: '運費 :1m 以上需追加材積費用', note: '* 雙北指定地區可免運' },
  { text: '運費 : 物流 拆單費用' },
  { text: '運費 : 偏遠地區、離島' },
]

/** 固定備註區 8 行（規則 4.4 整段，逐字照放）。 */
export const FIXED_REMARKS: readonly string[] = [
  '* 此為未稅報價，需開發票，營業稅另計',
  '* 燈帶整包販售、鋁材整支(3m)販售，另有加工服務',
  '* 燈裁費 : 非整包燈帶裁切+焊線 : 100/段',
  '* 鋁裁費 : 3m以下鋁材裁切 : 100/段，建議約250cm容易進電梯',
  '* 貼材費 : 燈帶貼上鋁材費 : 150/段',
  '* 加工餘料未說明則一並歸還客戶',
  '* SMD款 12V燈帶每段最長5m、24V燈帶每段最長10m',
  '* COB款 12V燈帶每段最長4m、24V燈帶每段最長8m',
]

/** 案例優惠條款四項（規則 4.3「案例優惠條款」列 a-d，換取行銷素材的折扣條件）。 */
export const CASE_PROMO_TERMS: readonly string[] = [
  'a. 現場燈效清楚照片15張',
  'b. 手機 4k/60fps 15s×4 影片',
  'c. 同意竣工後前往拍攝',
  'd. 同意社群媒體公開、標記',
]
