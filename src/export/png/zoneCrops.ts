// 分區截圖／樓層總覽圖匯出 — 設計書 §6.1、§6.2（PPT 素材來源）。
// 只吃 buildExportSvgElement + exportSvgToPng，不重刻 SVG 序列化邏輯。
import type { Project } from '../../domain/types'
import { bbox } from '../../domain/geometry'
import { buildDisplayNumbers } from '../../domain/numbering'
import { buildExportSvgElement } from './exportSvg'
import { exportSvgToPng, type ExportSvgToPngOptions } from './svgToPng'

export interface RenderedPng {
  dataUrl: string
  w: number
  h: number
}

/**
 * 離屏 svg 直接序列化即可，「不可」append 到 body 前掛 visibility:hidden——
 * 克隆會把該 style 帶進序列化結果，整張 SVG 隱形 → 匯出全空白（P3 驗收時實際踩到的 bug）。
 * img.decode 對 dataURL href 不需要元素在 DOM 上。
 */
async function renderHiddenSvg(svg: SVGSVGElement, opts: ExportSvgToPngOptions): Promise<string> {
  return exportSvgToPng(svg, opts)
}

/**
 * 對每個非排除 zone 產生分區截圖：viewBox = zone polygon bbox 外擴 8%，
 * 輸出寬 = max(1200, bbox寬×2)（受 exportSvgToPng 16M px 夾限）。
 */
export async function renderZoneCrops(project: Project): Promise<Record<string, RenderedPng>> {
  const numbers = buildDisplayNumbers(project)
  const result: Record<string, RenderedPng> = {}

  for (const zone of project.zones) {
    if (zone.excluded) continue
    if (zone.polygon.length === 0) continue
    const plan = project.plans.find((p) => p.id === zone.planId)
    if (!plan) continue

    const svg = buildExportSvgElement(plan, project.zones, project.points, project.lines, project.fixtureLibrary, numbers, {
      includePoints: true,
      includeZones: true,
      includeLines: true,
    })

    const box = bbox(zone.polygon)
    const w = box.maxX - box.minX
    const h = box.maxY - box.minY
    const padX = w * 0.08
    const padY = h * 0.08
    const viewBox = { x: box.minX - padX, y: box.minY - padY, w: w + padX * 2, h: h + padY * 2 }
    const outputW = Math.max(1200, viewBox.w * 2)
    const outputH = (viewBox.h / viewBox.w) * outputW

    const dataUrl = await renderHiddenSvg(svg, { viewBox, outputW })
    result[zone.id] = { dataUrl, w: outputW, h: outputH }
  }

  return result
}

/**
 * 樓層原圖匯出（需求總覽頁用）：不含點、不含區域，全圖輸出，
 * 寬 = min(imageNaturalW×2, 3000)。
 */
export async function renderPlanOverviewPng(project: Project, planId: string): Promise<RenderedPng> {
  const plan = project.plans.find((p) => p.id === planId)
  if (!plan) throw new Error(`renderPlanOverviewPng: 找不到樓層 ${planId}`)

  const numbers = buildDisplayNumbers(project)
  const svg = buildExportSvgElement(plan, project.zones, project.points, project.lines, project.fixtureLibrary, numbers, {
    includePoints: false,
    includeZones: false,
    includeLines: false,
  })

  const viewBox = { x: 0, y: 0, w: plan.imageNaturalW, h: plan.imageNaturalH }
  const outputW = Math.min(plan.imageNaturalW * 2, 3000)
  const outputH = (viewBox.h / viewBox.w) * outputW

  const dataUrl = await renderHiddenSvg(svg, { viewBox, outputW })
  return { dataUrl, w: outputW, h: outputH }
}
