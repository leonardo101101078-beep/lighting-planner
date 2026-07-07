// SVG → PNG 匯出 — 設計書 §6.1。只負責 svg→png 轉換；
// 「匯出時點大小改按底圖比例」由畫布層以 export 模式重繪處理，不在本檔案範圍。
import type { FloorPlan } from '../../domain/types'

/** Safari canvas 硬限制：總像素數夾上限（設計書 §6.1）。 */
const MAX_PIXELS = 16_000_000

export interface ExportViewBox {
  x: number
  y: number
  w: number
  h: number
}

export interface ExportSvgToPngOptions {
  viewBox: ExportViewBox
  outputW: number
}

/**
 * 克隆乾淨 <svg>（排除 overlay/選取層）、設定目標 viewBox 與輸出尺寸，
 * 序列化為 SVG dataURL → Image → canvas → PNG dataURL。
 */
export async function exportSvgToPng(
  svgEl: SVGSVGElement,
  opts: ExportSvgToPngOptions,
): Promise<string> {
  const { viewBox } = opts

  let outputW = opts.outputW
  let outputH = (viewBox.h / viewBox.w) * outputW

  const totalPixels = outputW * outputH
  if (totalPixels > MAX_PIXELS) {
    const scale = Math.sqrt(MAX_PIXELS / totalPixels)
    outputW *= scale
    outputH *= scale
  }
  outputW = Math.max(1, Math.round(outputW))
  outputH = Math.max(1, Math.round(outputH))

  const clone = svgEl.cloneNode(true) as SVGSVGElement
  clone.querySelectorAll('[data-export-exclude]').forEach((el) => el.remove())
  // 防呆：來源 svg 可能帶著隱藏用 style（visibility:hidden 等），序列化前一律清掉
  clone.removeAttribute('style')
  clone.setAttribute('viewBox', `${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`)
  clone.setAttribute('width', String(outputW))
  clone.setAttribute('height', String(outputH))

  const svgText = new XMLSerializer().serializeToString(clone)
  const svgDataUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText)

  const img = new Image()
  img.src = svgDataUrl
  await img.decode()

  const canvas = document.createElement('canvas')
  canvas.width = outputW
  canvas.height = outputH
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('無法建立畫布 context（PNG 匯出失敗）')
  ctx.drawImage(img, 0, 0, outputW, outputH)

  return canvas.toDataURL('image/png')
}

/** 全圖匯出：viewBox 蓋整張底圖、輸出 2x 底圖尺寸（受 16M px 夾限）。 */
export function exportFullPlanPng(svgEl: SVGSVGElement, plan: FloorPlan): Promise<string> {
  return exportSvgToPng(svgEl, {
    viewBox: { x: 0, y: 0, w: plan.imageNaturalW, h: plan.imageNaturalH },
    outputW: plan.imageNaturalW * 2,
  })
}

/** 觸發瀏覽器下載 dataURL 為檔案。 */
export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}
