// XLSX 報價單匯出 — 設計書 §6.3。只吃 domain/summary.ts 的 QuantitySummary 輸出＋
// project.extraItems，禁止自行遍歷 points/lines 重算（三處一致的架構保證，§6.0）。
//
// exceljs 動態載入，不進首屏 bundle（設計書第 1 節硬性限制）。
import type * as ExcelJS from 'exceljs'
import type { Project, ProjectMeta } from '../../domain/types'
import type { QuantityRow, QuantitySummary } from '../../domain/summaryTypes'
import { formatDateSlash } from '../../shared/format'
import { FIXED_REMARKS, FREIGHT_LINES } from '../../data/quoteConstants'
import {
  COLUMN_WIDTHS,
  HEADER_FILL_ARGB,
  HEADER_FONT_BOLD,
  HEADER_ROW,
  THIN_BORDER,
  TITLE_FONT_SIZE,
  TITLE_TEXT,
} from './quoteLayout'

/**
 * 產生報價單 XLSX Blob。
 *
 * 【規格未定義、自行決定，隨交付說明列出】：
 * 1. 「運費四列首列備註固定」——設計書 §6.3 條文寫「首列備註」，但工作流規則 4.1 原文
 *    明確把「* 雙北指定地區可免運」掛在第 2 列（1m 以上材積費）之後。本檔以工作流規則
 *    4.1 原文（quoteConstants.FREIGHT_LINES 逐字照抄）為準，備註掛在第 2 列，非首列。
 *    此為兩份來源文件互相矛盾，交付時列入「待人確認的假設」。
 * 2. 編號（A欄）流水號只套用在「品項列（notCharged=false）」區塊，符合條文字面規定；
 *    notCharged 列、extraItems 列、運費列、合計列的編號欄留空，不延續編號。
 * 3. 「牌價」（G欄）本階段無資料來源（設計書 0.5 決策#6：不做價格主檔），全表留空。
 * 4. meta.recipient／meta.quoteValidDays 附加列，位置放在固定備註區 8 行之後：
 *    先收件人／地址／電話（若有），再報價有效期（若有）。
 * 5. 未稅總額／營業稅／含稅總額三列與固定備註區之間空一列分隔，方便閱讀。
 * 6. 全表細框線套用範圍：標題列～含稅總額列（A~H）；固定備註區/收件資訊為自由文字，
 *    不套框線。
 * 7. 未校準線狀 summary.ts 回傳 actualLengthM=NaN（見 domain/summary.ts）；備註改標
 *    「實長未校準」而非「實長NaNm」（validate.ts 對此只是 🟡 提示，未阻擋匯出）。
 */
export async function buildQuoteXlsxBlob(project: Project, summary: QuantitySummary): Promise<Blob> {
  const ExcelJSMod = await import('exceljs')
  const workbook = new ExcelJSMod.Workbook()
  workbook.calcProperties.fullCalcOnLoad = true // 防部分 Excel 開檔公式顯示 0

  const sheet = workbook.addWorksheet('報價單')
  COLUMN_WIDTHS.forEach((width, i) => {
    sheet.getColumn(i + 1).width = width
  })

  // r1 標題「簡易報價表」，A1:H1 合併、16pt 粗體
  sheet.mergeCells('A1:H1')
  const titleCell = sheet.getCell('A1')
  titleCell.value = TITLE_TEXT
  titleCell.font = { size: TITLE_FONT_SIZE, bold: true }

  // r2 表頭：灰底粗體
  const headerRow = sheet.getRow(2)
  HEADER_ROW.forEach((text, i) => {
    const cell = headerRow.getCell(i + 1)
    cell.value = text
    cell.font = { bold: HEADER_FONT_BOLD }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL_ARGB } }
  })

  let r = 3
  const firstDataRow = r

  // r3+ 品項列：summary.rows 中 notCharged=false 者，編號流水 1..N
  let seq = 1
  for (const row of summary.rows.filter((x) => !x.notCharged)) {
    writeItemRow(sheet, r, {
      seq: seq++,
      name: row.displayName,
      qty: row.totalQty,
      unit: row.saleUnit,
      unitPrice: row.unitPrice,
      note: buildItemNote(row),
    })
    r++
  }

  // notCharged 列：品名加「（自購）」，單價/小計留空白，備註加「自購不計價」
  for (const row of summary.rows.filter((x) => x.notCharged)) {
    writeItemRow(sheet, r, {
      name: `${row.displayName}（自購）`,
      qty: row.totalQty,
      unit: row.saleUnit,
      unitPrice: undefined,
      note: appendNote(buildItemNote(row), '自購不計價'),
    })
    r++
  }

  // extraItems 列：qty 可負；qty<0 且備註空 → 補「（負扣，請補原因）」
  for (const item of project.extraItems) {
    const note = item.qty < 0 && !item.note ? '（負扣，請補原因）' : (item.note ?? '')
    writeItemRow(sheet, r, {
      name: item.name,
      qty: item.qty,
      unit: item.unit,
      unitPrice: item.unitPrice,
      note,
    })
    r++
  }

  // 運費四列：固定文字照抄，永遠存在、未發生金額填 0
  for (const line of FREIGHT_LINES) {
    const row = sheet.getRow(r)
    row.getCell('B').value = line.text
    row.getCell('F').value = 0
    if (line.note) row.getCell('H').value = line.note
    r++
  }

  const lastDataRow = r - 1

  // 未稅總額／營業稅／含稅總額
  const untaxedRow = r
  sheet.getCell(`B${r}`).value = '未稅總額'
  sheet.getCell(`F${r}`).value = { formula: `SUM(F${firstDataRow}:F${lastDataRow})` }
  r++

  const taxRow = r
  sheet.getCell(`B${r}`).value = '營業稅'
  // 捨入到元（ROUND, 0）為假設，交付說明列入「待人確認的假設」（設計書 §6.3、§12）。
  sheet.getCell(`F${r}`).value = { formula: `ROUND(F${untaxedRow}*0.05,0)` }
  r++

  const totalRow = r
  sheet.getCell(`B${r}`).value = '含稅總額'
  sheet.getCell(`F${r}`).value = { formula: `F${untaxedRow}+F${taxRow}` }
  r++

  // 全表細框線：標題列～含稅總額列
  applyThinBorder(sheet, totalRow)

  r++ // 與固定備註區空一列分隔（自行決定）

  // 固定備註區 8 行，逐字照放
  for (const line of FIXED_REMARKS) {
    sheet.getCell(`B${r}`).value = line
    r++
  }

  // 收件人資訊（規格 §2 recipient；有值才加）
  if (project.meta.recipient) {
    r++
    sheet.getCell(`B${r}`).value = `收件人：${project.meta.recipient.name}`
    r++
    sheet.getCell(`B${r}`).value = `地址：${project.meta.recipient.address}`
    r++
    sheet.getCell(`B${r}`).value = `電話：${project.meta.recipient.phone}`
    r++
  }

  // 報價有效期（有值才加）
  if (project.meta.quoteValidDays != null) {
    sheet.getCell(`B${r}`).value = buildQuoteValidText(project.meta)
    r++
  }

  const buffer = await workbook.xlsx.writeBuffer()
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

/** 品項列共用寫入邏輯：A編號(選填)/B品名/C數量/D單位/E單價(選填)/F小計公式/H備註。 */
function writeItemRow(
  sheet: ExcelJS.Worksheet,
  r: number,
  data: { seq?: number; name: string; qty: number; unit: string; unitPrice?: number; note: string },
): void {
  const row = sheet.getRow(r)
  if (data.seq !== undefined) row.getCell('A').value = data.seq
  row.getCell('B').value = data.name
  row.getCell('C').value = data.qty
  row.getCell('D').value = data.unit
  if (data.unitPrice !== undefined) row.getCell('E').value = data.unitPrice
  // 小計＝真公式，單價留空時 Excel 空*數=0，公式照放（規格明定）
  row.getCell('F').value = { formula: `C${r}*E${r}` }
  if (data.note) row.getCell('H').value = data.note
}

/**
 * 備註＝row.zoneNote，線狀加「實長{X}m」。
 * summary.ts 對未校準線狀回傳 actualLengthM=NaN（非 undefined，見 domain/summary.ts），
 * 此時無法算出實長，改標「實長未校準」（措辭沿用 §2.1 衍生值規則的「未校準」）。
 */
function buildItemNote(row: QuantityRow): string {
  if (typeof row.actualLengthM === 'number') {
    if (Number.isNaN(row.actualLengthM)) return appendNote(row.zoneNote, '實長未校準')
    return appendNote(row.zoneNote, `實長${trimTrailingZero(row.actualLengthM)}m`)
  }
  return row.zoneNote
}

/** 在既有備註後補一段文字，備註為空時直接回傳補充文字。 */
function appendNote(base: string, extra: string): string {
  return base ? `${base}，${extra}` : extra
}

/** 去除多餘小數位末尾 0（8.25 保留、8.00 → 8）。 */
function trimTrailingZero(n: number): string {
  return Number(n.toFixed(2)).toString()
}

function buildQuoteValidText(meta: ProjectMeta): string {
  return `報價有效期：${formatDateSlash(meta.deliveryDateISO)} 起 ${meta.quoteValidDays} 天`
}

/** 全表細框線：A1~H{lastRow} 每一格套 thin border。 */
function applyThinBorder(sheet: ExcelJS.Worksheet, lastRow: number): void {
  for (let rowNum = 1; rowNum <= lastRow; rowNum++) {
    const row = sheet.getRow(rowNum)
    for (let col = 1; col <= HEADER_ROW.length; col++) {
      const cell = row.getCell(col)
      cell.border = { top: THIN_BORDER, left: THIN_BORDER, bottom: THIN_BORDER, right: THIN_BORDER }
    }
  }
}
