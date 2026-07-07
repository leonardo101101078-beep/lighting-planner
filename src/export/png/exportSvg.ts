// 離屏建立匯出用乾淨 SVG — 設計書 §6.1。不依賴畫布 DOM
// （多樓層匯出時，非當前分頁的其他樓層畫布根本沒掛載，不能用 CanvasStage 的 <svg>）。
// 純建構函式：document.createElementNS 手刻元素樹，不掛事件、無 overlay。
// 硬性限制（設計書第 1 節）：禁 <filter>/<foreignObject>，光暈一律 radialGradient，
// 文字一律系統字體串。
import type { FixtureType, FloorPlan, LightPoint, LineFixture, Zone } from '../../domain/types'
import { bbox } from '../../domain/geometry'
import { lineLengthCm, formatLength } from '../../domain/lineLength'

const SVG_NS = 'http://www.w3.org/2000/svg'
const XLINK_NS = 'http://www.w3.org/1999/xlink'
const FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif'

export interface BuildExportSvgOptions {
  includePoints: boolean
  includeZones: boolean
  includeLines: boolean
}

/**
 * 建立匯出用 <svg>：viewBox = 0 0 imageNaturalW imageNaturalH。
 * 點大小依設計書 §6.1：實心圓直徑 = imageNaturalW 的 1.6%（夾 12–40px）；
 * 暈圈直徑 = 實心 2.2 倍；序號字級 = 實心直徑 0.9 倍。
 * draft 點與排除區點照畫（傳入的 points/zones 已決定範圍，本函式不再篩選 draft/excluded——
 * PNG 是給人看的位置圖）。
 */
export function buildExportSvgElement(
  plan: FloorPlan,
  zones: Zone[],
  points: LightPoint[],
  lines: LineFixture[],
  fixtures: FixtureType[],
  numbers: Map<string, string>,
  opts: BuildExportSvgOptions,
): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg') as SVGSVGElement
  svg.setAttribute('viewBox', `0 0 ${plan.imageNaturalW} ${plan.imageNaturalH}`)
  svg.setAttribute('width', String(plan.imageNaturalW))
  svg.setAttribute('height', String(plan.imageNaturalH))

  svg.appendChild(buildBaseImage(plan))

  const planZones = zones.filter((z) => z.planId === plan.id)
  const planPoints = points.filter((p) => p.planId === plan.id)
  const planLines = lines.filter((l) => l.planId === plan.id)

  // 點/線共用：實心圓直徑 = imageNaturalW 的 1.6%（夾 12–40px）；線寬 = 點直徑 0.5 倍（§6.1）。
  const dotDiameter = clamp(plan.imageNaturalW * 0.016, 12, 40)
  const dotR = dotDiameter / 2
  const glowR = (dotDiameter * 2.2) / 2
  const fontSize = dotDiameter * 0.9

  if (opts.includeZones) {
    const zoneGroup = document.createElementNS(SVG_NS, 'g')
    for (const zone of planZones) {
      if (zone.polygon.length === 0) continue
      zoneGroup.appendChild(buildZonePolygon(zone))
      const label = buildZoneLabel(zone)
      if (label) zoneGroup.appendChild(label)
    }
    svg.appendChild(zoneGroup)
  }

  if (opts.includeLines) {
    const fixtureById = new Map(fixtures.map((f) => [f.id, f]))
    const lineGroup = document.createElementNS(SVG_NS, 'g')
    const lineStrokeW = dotDiameter * 0.5
    for (const line of planLines) {
      const fixture = line.fixtureTypeId ? fixtureById.get(line.fixtureTypeId) : undefined
      const label = numbers.get(line.id) ?? ''
      lineGroup.appendChild(buildLineGroup(line, fixture, label, plan, lineStrokeW, fontSize))
    }
    svg.appendChild(lineGroup)
  }

  if (opts.includePoints) {
    const fixtureById = new Map(fixtures.map((f) => [f.id, f]))

    const defs = document.createElementNS(SVG_NS, 'defs')
    for (const fixture of fixtures) {
      defs.appendChild(buildGlowGradient(fixture))
    }
    svg.appendChild(defs)

    const pointGroup = document.createElementNS(SVG_NS, 'g')
    for (const point of planPoints) {
      const fixture = point.fixtureTypeId ? fixtureById.get(point.fixtureTypeId) : undefined
      const label = numbers.get(point.id) ?? ''
      pointGroup.appendChild(buildPointGroup(point, fixture, label, dotR, glowR, fontSize))
    }
    svg.appendChild(pointGroup)
  }

  return svg
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v))
}

function buildBaseImage(plan: FloorPlan): SVGImageElement {
  const image = document.createElementNS(SVG_NS, 'image') as SVGImageElement
  image.setAttributeNS(XLINK_NS, 'href', plan.imageDataUrl)
  image.setAttribute('href', plan.imageDataUrl)
  image.setAttribute('x', '0')
  image.setAttribute('y', '0')
  image.setAttribute('width', String(plan.imageNaturalW))
  image.setAttribute('height', String(plan.imageNaturalH))
  return image
}

function buildZonePolygon(zone: Zone): SVGPolygonElement {
  const polygon = document.createElementNS(SVG_NS, 'polygon') as SVGPolygonElement
  polygon.setAttribute('points', zone.polygon.map((p) => `${p.x},${p.y}`).join(' '))
  polygon.setAttribute('fill', zone.color)
  polygon.setAttribute('fill-opacity', '0.18')
  polygon.setAttribute('stroke', zone.color)
  polygon.setAttribute('stroke-width', '1.5')
  return polygon
}

function buildZoneLabel(zone: Zone): SVGTextElement | null {
  const box = bbox(zone.polygon)
  const text = document.createElementNS(SVG_NS, 'text') as SVGTextElement
  text.setAttribute('x', String((box.minX + box.maxX) / 2))
  text.setAttribute('y', String(box.minY - 6))
  text.setAttribute('font-size', '13')
  text.setAttribute('fill', '#1f1c18')
  text.setAttribute('stroke', '#ffffff')
  text.setAttribute('stroke-width', '2.5')
  text.setAttribute('paint-order', 'stroke')
  text.setAttribute('font-weight', 'bold')
  text.setAttribute('text-anchor', 'middle')
  text.setAttribute('font-family', FONT)
  text.textContent = `${zone.code} ${zone.name}`
  return text
}

function buildGlowGradient(fixture: FixtureType): SVGRadialGradientElement {
  const grad = document.createElementNS(SVG_NS, 'radialGradient') as SVGRadialGradientElement
  grad.setAttribute('id', `export-glow-${fixture.id}`)
  grad.setAttribute('cx', '50%')
  grad.setAttribute('cy', '50%')
  grad.setAttribute('r', '50%')

  const stop1 = document.createElementNS(SVG_NS, 'stop')
  stop1.setAttribute('offset', '0%')
  stop1.setAttribute('stop-color', fixture.dotColor)
  stop1.setAttribute('stop-opacity', '0.55')
  grad.appendChild(stop1)

  const stop2 = document.createElementNS(SVG_NS, 'stop')
  stop2.setAttribute('offset', '100%')
  stop2.setAttribute('stop-color', fixture.dotColor)
  stop2.setAttribute('stop-opacity', '0')
  grad.appendChild(stop2)

  return grad
}

function buildPointGroup(
  point: LightPoint,
  fixture: FixtureType | undefined,
  label: string,
  dotR: number,
  glowR: number,
  fontSize: number,
): SVGGElement {
  const g = document.createElementNS(SVG_NS, 'g') as SVGGElement

  if (fixture) {
    const glow = document.createElementNS(SVG_NS, 'circle')
    glow.setAttribute('cx', String(point.x))
    glow.setAttribute('cy', String(point.y))
    glow.setAttribute('r', String(glowR))
    glow.setAttribute('fill', `url(#export-glow-${fixture.id})`)
    g.appendChild(glow)
  }

  const dot = document.createElementNS(SVG_NS, 'circle')
  dot.setAttribute('cx', String(point.x))
  dot.setAttribute('cy', String(point.y))
  dot.setAttribute('r', String(dotR))
  dot.setAttribute('fill', fixture ? fixture.dotColor : '#555555')
  dot.setAttribute('stroke', fixture ? 'rgba(0,0,0,0.4)' : '#cccccc')
  dot.setAttribute('stroke-width', '1')
  g.appendChild(dot)

  // 匯出底圖多為白底 CAD 圖：深字＋白描邊（paint-order 先描邊）才清晰
  const text = document.createElementNS(SVG_NS, 'text')
  text.setAttribute('x', String(point.x + dotR + 3))
  text.setAttribute('y', String(point.y + fontSize * 0.35))
  text.setAttribute('font-size', String(fontSize))
  text.setAttribute('fill', '#1f1c18')
  text.setAttribute('stroke', '#ffffff')
  text.setAttribute('stroke-width', String(Math.max(2, fontSize * 0.18)))
  text.setAttribute('paint-order', 'stroke')
  text.setAttribute('font-weight', 'bold')
  text.setAttribute('font-family', FONT)
  text.textContent = label
  g.appendChild(text)

  return g
}

/** 線燈：折線（線寬 = 點直徑 0.5 倍，無型號=灰虛線）＋中點序號/實長標籤（深字白描邊，比照點標籤樣式）。 */
function buildLineGroup(
  line: LineFixture,
  fixture: FixtureType | undefined,
  label: string,
  plan: FloorPlan,
  strokeW: number,
  fontSize: number,
): SVGGElement {
  const g = document.createElementNS(SVG_NS, 'g') as SVGGElement

  const polyline = document.createElementNS(SVG_NS, 'polyline')
  polyline.setAttribute('points', line.vertices.map((v) => `${v.x},${v.y}`).join(' '))
  polyline.setAttribute('fill', 'none')
  polyline.setAttribute('stroke', fixture ? fixture.dotColor : '#888888')
  polyline.setAttribute('stroke-width', String(strokeW))
  polyline.setAttribute('stroke-linecap', 'round')
  polyline.setAttribute('stroke-linejoin', 'round')
  if (!fixture) polyline.setAttribute('stroke-dasharray', `${strokeW * 1.5} ${strokeW}`)
  g.appendChild(polyline)

  const mid = line.vertices[Math.floor(line.vertices.length / 2)]
  if (mid) {
    const lengthText = formatLength(lineLengthCm(line, plan), plan.sourceGrade === 'photo')
    const text = document.createElementNS(SVG_NS, 'text')
    text.setAttribute('x', String(mid.x))
    text.setAttribute('y', String(mid.y - fontSize * 0.6))
    text.setAttribute('font-size', String(fontSize))
    text.setAttribute('fill', '#1f1c18')
    text.setAttribute('stroke', '#ffffff')
    text.setAttribute('stroke-width', String(Math.max(2, fontSize * 0.18)))
    text.setAttribute('paint-order', 'stroke')
    text.setAttribute('font-weight', 'bold')
    text.setAttribute('text-anchor', 'middle')
    text.setAttribute('font-family', FONT)
    text.textContent = `${label} ${lengthText}`
    g.appendChild(text)
  }

  return g
}
