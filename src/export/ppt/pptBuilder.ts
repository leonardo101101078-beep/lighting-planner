// PPTX 版型 B 匯出 — 設計書 §6.2。只吃 domain/summary.ts 的 QuantitySummary 輸出＋
// export/png/zoneCrops.ts 產生的截圖素材，禁止自行遍歷 points/lines 重算
//（三處一致的架構保證，§6.0）。
//
// pptxgenjs 動態載入，不進首屏 bundle（設計書第 1 節硬性限制）。
import type PptxGenJS from 'pptxgenjs'
import type { FixtureType, Project, ProjectMeta, Zone } from '../../domain/types'
import type { QuantityRow, QuantitySummary } from '../../domain/summaryTypes'
import type { RenderedPng } from '../png/zoneCrops'
import { formatDateSlash } from '../../shared/format'
import { COVER, FONT_FACE, OVERVIEW, PLAN_IMAGE_PAGE, SLIDE_H, SLIDE_W, SUMMARY_TABLE, ZONE_PAGE } from './slideLayouts'

export interface PptAssets {
  /** 各樓層原圖（不含點）— planId 對應。需求總覽頁／純原圖頁用。 */
  overviews: Record<string, RenderedPng>
  /** 各非排除 zone 分區截圖 — zoneId 對應。每區一頁用。 */
  zoneShots: Record<string, RenderedPng>
}

/**
 * 產生 PPTX Blob。
 *
 * 【規格未定義、自行決定，隨交付說明列出】：
 * 1. 多樓層需求總覽：第一層出完整需求總覽頁（含基本需求/方案建議），其餘樓層各加一頁
 *    「{plan.name} 原圖」純圖頁（此為協調者裁決，非本檔自行決定，記錄於此供對照）。
 * 2. 產品卡行5 備註：資料源 = 該區該款所有點位（含點狀 LightPoint 與線狀 LineFixture）
 *    note 欄位，去重、去空值後以「；」串接；全部為空則整行不顯示（協調者裁決）。
 *    備註過長（>60 字）時截斷加「…」以近似「最多 2 行」限制。
 * 3. 「光角」欄位 beamAngle 為 optional（線狀燈具無此欄位）：無值時只顯示 `({beamType})`，
 *    省略度數。
 * 4. 區小計（右上角）僅顯示於該區首頁；卡片超過 4 張的續頁不重複小計數字。
 * 5. 續頁沿用同一張分區截圖（版型欄位固定，重複顯示不影響資訊正確性）。
 * 6. 數量彙總頁比照 notCharged 品項顯示規則，品名附加「（自購）」；表格區塊座標
 *    （x0.4 y1.0 寬滿版）規格未給座標，採與其他頁一致的邊界安全值。
 */
export async function buildPptxBlob(
  project: Project,
  summary: QuantitySummary,
  assets: PptAssets,
): Promise<Blob> {
  const PptxGenJSMod = await import('pptxgenjs')
  const PptxGenJSCtor = PptxGenJSMod.default
  const pptx = new PptxGenJSCtor()

  pptx.defineLayout({ name: 'LP_16x9', width: SLIDE_W, height: SLIDE_H })
  pptx.layout = 'LP_16x9'

  addCoverSlide(pptx, project.meta)
  addOverviewSlides(pptx, project, assets.overviews)
  addZonePages(pptx, project, summary, assets.zoneShots)
  addSummaryTableSlide(pptx, summary)

  const blob = (await pptx.write({ outputType: 'blob' })) as Blob
  return blob
}

// ---------- 封面 ----------

function addCoverSlide(pptx: PptxGenJS, meta: ProjectMeta): void {
  const slide = pptx.addSlide()

  slide.addShape('rect', {
    x: COVER.bannerX,
    y: COVER.bannerY,
    w: COVER.bannerW,
    h: COVER.bannerH,
    fill: { color: COVER.bannerColor },
    line: { type: 'none' },
  })

  slide.addText(meta.customerName, {
    x: 0,
    y: COVER.nameY,
    w: SLIDE_W,
    h: COVER.nameH,
    fontSize: COVER.nameFontSize,
    bold: true,
    align: 'center',
    fontFace: FONT_FACE,
  })

  slide.addText(COVER.subtitleText, {
    x: 0,
    y: COVER.subtitleY,
    w: SLIDE_W,
    h: COVER.subtitleH,
    fontSize: COVER.subtitleFontSize,
    align: 'center',
    fontFace: FONT_FACE,
  })

  slide.addText(
    [
      { text: formatDateSlash(meta.deliveryDateISO), options: { breakLine: true } },
      { text: meta.companyName, options: { breakLine: true } },
      { text: meta.handler, options: { breakLine: true } },
    ],
    {
      x: COVER.footerX,
      y: COVER.footerY,
      w: COVER.footerW,
      h: COVER.footerH,
      fontSize: COVER.footerFontSize,
      fontFace: FONT_FACE,
    },
  )
}

// ---------- 需求總覽／樓層原圖頁 ----------

/** 第一層出完整需求總覽頁；其餘樓層各加一頁純原圖頁（標題＝plan.name）。 */
function addOverviewSlides(pptx: PptxGenJS, project: Project, overviews: Record<string, RenderedPng>): void {
  project.plans.forEach((plan, index) => {
    const asset = overviews[plan.id]
    if (index === 0) {
      addOverviewSlide(pptx, project.meta, asset)
    } else {
      addPlanImageSlide(pptx, plan, asset)
    }
  })
}

function addOverviewSlide(pptx: PptxGenJS, meta: ProjectMeta, asset: RenderedPng | undefined): void {
  const slide = pptx.addSlide()

  slide.addText(OVERVIEW.titleText, {
    x: OVERVIEW.titleX,
    y: OVERVIEW.titleY,
    fontSize: OVERVIEW.titleFontSize,
    bold: true,
    fontFace: FONT_FACE,
  })

  if (asset) {
    const { w, h } = fitInBox(asset.w, asset.h, OVERVIEW.imageMaxW, OVERVIEW.imageMaxH)
    slide.addImage({ data: asset.dataUrl, x: OVERVIEW.imageX, y: OVERVIEW.imageY, w, h })
  }

  const runs: { text: string; options: { breakLine: boolean; bold?: boolean; fontSize: number } }[] = []
  runs.push({ text: OVERVIEW.basicRequirementsHeading, options: { breakLine: true, bold: true, fontSize: OVERVIEW.headingFontSize } })
  for (const item of meta.basicRequirements) {
    runs.push({ text: `・${item}`, options: { breakLine: true, fontSize: OVERVIEW.bodyFontSize } })
  }
  runs.push({ text: '', options: { breakLine: true, fontSize: OVERVIEW.bodyFontSize } }) // 近似「空 0.3」的段落間距
  runs.push({ text: OVERVIEW.proposalPointsHeading, options: { breakLine: true, bold: true, fontSize: OVERVIEW.headingFontSize } })
  for (const item of meta.proposalPoints) {
    runs.push({ text: `・${item}`, options: { breakLine: true, fontSize: OVERVIEW.bodyFontSize } })
  }

  slide.addText(runs, {
    x: OVERVIEW.textX,
    y: OVERVIEW.textY,
    w: OVERVIEW.textW,
    h: SLIDE_H - OVERVIEW.textY - 0.3,
    fontFace: FONT_FACE,
    valign: 'top',
  })
}

function addPlanImageSlide(pptx: PptxGenJS, plan: Project['plans'][number], asset: RenderedPng | undefined): void {
  const slide = pptx.addSlide()

  slide.addText(plan.name, {
    x: PLAN_IMAGE_PAGE.titleX,
    y: PLAN_IMAGE_PAGE.titleY,
    fontSize: PLAN_IMAGE_PAGE.titleFontSize,
    bold: true,
    fontFace: FONT_FACE,
  })

  if (asset) {
    const { w, h } = fitInBox(asset.w, asset.h, PLAN_IMAGE_PAGE.imageMaxW, PLAN_IMAGE_PAGE.imageMaxH)
    slide.addImage({ data: asset.dataUrl, x: PLAN_IMAGE_PAGE.imageX, y: PLAN_IMAGE_PAGE.imageY, w, h })
  }
}

// ---------- 每區一頁 ----------

function addZonePages(pptx: PptxGenJS, project: Project, summary: QuantitySummary, zoneShots: Record<string, RenderedPng>): void {
  for (const zone of project.zones) {
    if (zone.excluded) continue

    const rows = summary.rows.filter((row) => row.perZone.some((z) => z.zoneId === zone.id && z.qty > 0))
    if (rows.length === 0) continue

    const asset = zoneShots[zone.id]
    const subtotal = computeZoneSubtotal(zone, rows)

    const pageCount = Math.ceil(rows.length / ZONE_PAGE.maxCardsPerPage)
    for (let page = 0; page < pageCount; page++) {
      const isFirstPage = page === 0
      const slide = pptx.addSlide()
      const title = isFirstPage ? `${zone.code} ${zone.name}` : `${zone.code} ${zone.name}（續）`

      slide.addText(title, {
        x: ZONE_PAGE.titleX,
        y: ZONE_PAGE.titleY,
        fontSize: ZONE_PAGE.titleFontSize,
        bold: true,
        fontFace: FONT_FACE,
      })

      if (isFirstPage && subtotal != null) {
        slide.addText(`小計 : ${subtotal}`, {
          x: ZONE_PAGE.subtotalX,
          y: ZONE_PAGE.subtotalY,
          w: ZONE_PAGE.subtotalW,
          fontSize: ZONE_PAGE.subtotalFontSize,
          bold: true,
          align: 'right',
          fontFace: FONT_FACE,
        })
      }

      if (asset) {
        const { w, h } = fitInBox(asset.w, asset.h, ZONE_PAGE.imageMaxW, ZONE_PAGE.imageMaxH)
        slide.addImage({ data: asset.dataUrl, x: ZONE_PAGE.imageX, y: ZONE_PAGE.imageY, w, h })
      }

      const pageRows = rows.slice(page * ZONE_PAGE.maxCardsPerPage, (page + 1) * ZONE_PAGE.maxCardsPerPage)
      pageRows.forEach((row, i) => {
        const qty = row.perZone.find((z) => z.zoneId === zone.id)?.qty ?? 0
        addZoneCard(slide, project, zone, row, qty, ZONE_PAGE.firstCardY + i * (ZONE_PAGE.cardH + ZONE_PAGE.cardGap))
      })
    }
  }
}

/** 該區全部款式（notCharged 除外）都有 unitPrice → Σ(單價×該區數量)；任一款沒填 → null（不顯示）。 */
function computeZoneSubtotal(zone: Zone, rows: QuantityRow[]): number | null {
  let total = 0
  for (const row of rows) {
    if (row.notCharged) continue
    if (row.unitPrice == null) return null
    const qty = row.perZone.find((z) => z.zoneId === zone.id)?.qty ?? 0
    total += row.unitPrice * qty
  }
  return total
}

function addZoneCard(
  slide: PptxGenJS.Slide,
  project: Project,
  zone: Zone,
  row: QuantityRow,
  qty: number,
  cardY: number,
): void {
  const fixture = row.fixture
  const { nameText, fontSize: line1FontSize } = buildCardName(fixture)
  const chargedSuffix = row.notCharged ? '（自購）' : ''

  // 行1：● {series} {styleName}（自購）×{qty}
  slide.addText(
    [
      { text: '● ', options: { color: hexColor(fixture.dotColor), bold: true, fontSize: line1FontSize } },
      { text: `${nameText}${chargedSuffix} ×${qty}`, options: { bold: true, fontSize: line1FontSize } },
    ],
    { x: ZONE_PAGE.cardX, y: cardY, w: ZONE_PAGE.cardW, h: 0.28, fontFace: FONT_FACE, valign: 'top' },
  )

  // 行2：嵌孔 : {holeMm}mm/{watt}w（無 holeMm 則 {watt}w/m）
  const specText = fixture.holeMm != null ? `${fixture.holeMm}mm/${fixture.watt}w` : `${fixture.watt}w/m`
  slide.addText(`嵌孔 : ${specText}`, {
    x: ZONE_PAGE.cardX,
    y: cardY + 0.3,
    w: ZONE_PAGE.cardW,
    h: 0.22,
    fontSize: ZONE_PAGE.line2FontSize,
    fontFace: FONT_FACE,
  })

  // 行3：光角 : {beamAngle}度 ({beamType})　色溫 : {colorControl}（遙控調色黃底 highlight）
  const beamAngleText = fixture.beamAngle != null ? `${fixture.beamAngle}度 ` : ''
  const beamTypeText = fixture.beamType ?? ''
  const line3Prefix = `光角 : ${beamAngleText}(${beamTypeText})　色溫 : `
  const colorControlOptions: PptxGenJS.TextPropsOptions =
    fixture.colorControl === '遙控調色'
      ? { fontSize: ZONE_PAGE.line3FontSize, highlight: ZONE_PAGE.highlightColor }
      : { fontSize: ZONE_PAGE.line3FontSize }
  slide.addText(
    [
      { text: line3Prefix, options: { fontSize: ZONE_PAGE.line3FontSize } },
      { text: fixture.colorControl, options: colorControlOptions },
    ],
    { x: ZONE_PAGE.cardX, y: cardY + 0.54, w: ZONE_PAGE.cardW, h: 0.22, fontFace: FONT_FACE },
  )

  // 行4：售價 : {unitPrice ?? '＿＿＿'}/{saleUnit}（notCharged → 售價 : —）
  const priceText = row.notCharged ? '售價 : —' : `售價 : ${fixture.unitPrice ?? '＿＿＿'}/${fixture.saleUnit}`
  slide.addText(priceText, {
    x: ZONE_PAGE.cardX,
    y: cardY + 0.78,
    w: ZONE_PAGE.cardW,
    h: 0.22,
    fontSize: ZONE_PAGE.line4FontSize,
    fontFace: FONT_FACE,
  })

  // 行5：備註（該區該款所有點位/線位 note，去重去空、「；」串接，全空則不顯示）
  const noteText = collectZoneFixtureNotes(project, zone.id, fixture.id)
  if (noteText) {
    slide.addText(truncateNote(noteText), {
      x: ZONE_PAGE.cardX,
      y: cardY + 1.02,
      w: ZONE_PAGE.cardW,
      h: 0.36,
      fontSize: ZONE_PAGE.line5FontSize,
      color: ZONE_PAGE.line5Color,
      fontFace: FONT_FACE,
    })
  }
}

/** 品名 = `{series} {styleName}`；>20 字降級 11pt；>28 字截斷加「…」。 */
function buildCardName(fixture: FixtureType): { nameText: string; fontSize: number } {
  const base = `${fixture.series} ${fixture.styleName}`
  const fontSize = base.length > ZONE_PAGE.nameMaxCharsSmall ? ZONE_PAGE.nameFontSizeSmall : ZONE_PAGE.line1FontSize
  const nameText = base.length > ZONE_PAGE.nameMaxCharsTruncate ? `${base.slice(0, ZONE_PAGE.nameMaxCharsTruncate)}…` : base
  return { nameText, fontSize }
}

/** 該區該款所有點位（LightPoint）與線位（LineFixture）note，去空值去重複，「；」串接。 */
function collectZoneFixtureNotes(project: Project, zoneId: string, fixtureTypeId: string): string {
  const notes = new Set<string>()
  for (const p of project.points) {
    if (p.draft) continue
    if (p.zoneId !== zoneId || p.fixtureTypeId !== fixtureTypeId) continue
    const note = p.note?.trim()
    if (note) notes.add(note)
  }
  for (const l of project.lines) {
    if (l.zoneId !== zoneId || l.fixtureTypeId !== fixtureTypeId) continue
    const note = l.note?.trim()
    if (note) notes.add(note)
  }
  return Array.from(notes).join('；')
}

/** 備註過長時截斷，近似「最多 2 行」限制（無法在此量測實際渲染換行，採字數近似值）。 */
function truncateNote(text: string): string {
  const MAX_CHARS = 60
  return text.length > MAX_CHARS ? `${text.slice(0, MAX_CHARS)}…` : text
}

// ---------- 數量彙總頁 ----------

function addSummaryTableSlide(pptx: PptxGenJS, summary: QuantitySummary): void {
  const slide = pptx.addSlide()

  slide.addText(SUMMARY_TABLE.titleText, {
    x: SUMMARY_TABLE.titleX,
    y: SUMMARY_TABLE.titleY,
    fontSize: SUMMARY_TABLE.titleFontSize,
    bold: true,
    fontFace: FONT_FACE,
  })

  const headerRow: PptxGenJS.TableRow = SUMMARY_TABLE.headers.map((text) => ({
    text,
    options: { bold: true, fill: { color: SUMMARY_TABLE.headerFill }, fontSize: SUMMARY_TABLE.fontSize },
  }))

  const dataRows: PptxGenJS.TableRow[] = summary.rows.map((row) => {
    const name = row.notCharged ? `${row.displayName}（自購）` : row.displayName
    const qtyText = Number.isNaN(row.totalQty) ? '未校準' : String(row.totalQty)
    return [
      { text: name, options: { fontSize: SUMMARY_TABLE.fontSize } },
      { text: qtyText, options: { fontSize: SUMMARY_TABLE.fontSize } },
      { text: row.zoneNote, options: { fontSize: SUMMARY_TABLE.fontSize } },
    ]
  })

  slide.addTable([headerRow, ...dataRows], {
    x: SUMMARY_TABLE.tableX,
    y: SUMMARY_TABLE.tableY,
    w: SUMMARY_TABLE.tableW,
    colW: SUMMARY_TABLE.colW,
    fontFace: FONT_FACE,
    fontSize: SUMMARY_TABLE.fontSize,
    border: { type: 'solid', color: '999999', pt: 0.75 },
  })
}

// ---------- 共用工具 ----------

/** 依 asset 原始 w/h 保持長寬比，fit 進 maxW×maxH 框（左上角錨定）。 */
function fitInBox(assetW: number, assetH: number, maxW: number, maxH: number): { w: number; h: number } {
  const scale = Math.min(maxW / assetW, maxH / assetH)
  return { w: assetW * scale, h: assetH * scale }
}

/** dotColor 存的是 CSS hex（含 #），pptxgenjs 顏色不吃 #，去掉前綴。 */
function hexColor(cssHex: string): string {
  return cssHex.replace(/^#/, '')
}
