// Overlay：選取框／繪製預覽線／拖曳中的臨時位置圓點／吸附輔助線（§4.3#9）。全部 pointer-events:none，
// 獨立 <g data-export-exclude>，供後續 PNG 匯出克隆 svg 時剔除本層。框線用 non-scaling-stroke。
import { useProjectStore } from '../../store/projectStore'
import type { XY } from '../../domain/types'
import type { SnapGuide } from '../interactions/snapping'

const SNAP_COLOR = '#00e5ff' // 亮青色

/** 箭頭三角形頂點字串：tip 為箭頭尖端，(dirX, dirY) 為指向 tip 的單位向量 */
function arrowHeadPoints(tip: XY, dirX: number, dirY: number, size: number): string {
  const backX = tip.x - dirX * size
  const backY = tip.y - dirY * size
  const perpX = -dirY * size * 0.5
  const perpY = dirX * size * 0.5
  return `${tip.x},${tip.y} ${backX + perpX},${backY + perpY} ${backX - perpX},${backY - perpY}`
}

export function OverlayLayer({
  zoomScale,
  marqueeRect,
  dragPreview,
  drawZone,
  drawLine,
  guides,
}: {
  zoomScale: number
  marqueeRect: { x0: number; y0: number; x1: number; y1: number } | null
  dragPreview: Map<string, XY> | null
  drawZone: { vertices: XY[]; previewPoint: XY | null }
  drawLine?: { vertices: XY[]; previewPoint: XY | null }
  guides?: SnapGuide[]
}) {
  const points = useProjectStore((s) => s.project.points)
  const fixtureLibrary = useProjectStore((s) => s.project.fixtureLibrary)
  const fixtureById = new Map(fixtureLibrary.map((f) => [f.id, f]))
  const pointById = new Map(points.map((p) => [p.id, p]))

  const r = 7 / zoomScale
  const previewVertices = drawZone.previewPoint ? [...drawZone.vertices, drawZone.previewPoint] : drawZone.vertices

  return (
    <g data-export-exclude pointerEvents="none">
      {marqueeRect && (
        <rect
          x={marqueeRect.x0}
          y={marqueeRect.y0}
          width={marqueeRect.x1 - marqueeRect.x0}
          height={marqueeRect.y1 - marqueeRect.y0}
          fill="rgba(201,168,106,0.12)"
          stroke="#c9a86a"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      )}

      {dragPreview &&
        Array.from(dragPreview.entries()).map(([id, pos]) => {
          const point = pointById.get(id)
          const fixture = point?.fixtureTypeId ? fixtureById.get(point.fixtureTypeId) : undefined
          return (
            <circle
              key={id}
              cx={pos.x}
              cy={pos.y}
              r={r}
              fill={fixture ? fixture.dotColor : '#888888'}
              stroke="#c9a86a"
              strokeWidth={2 / zoomScale}
            />
          )
        })}

      {guides?.map((g, i) => {
        if (g.kind === 'align-x' || g.kind === 'align-y') {
          return (
            <line
              key={`guide-${i}`}
              x1={g.from.x}
              y1={g.from.y}
              x2={g.to.x}
              y2={g.to.y}
              stroke={SNAP_COLOR}
              strokeWidth={1.5}
              strokeDasharray="4 3"
              vectorEffect="non-scaling-stroke"
            />
          )
        }
        // equidistant：雙向小箭頭線＋中點間距標籤
        const dx = g.to.x - g.from.x
        const dy = g.to.y - g.from.y
        const len = Math.hypot(dx, dy) || 1
        const ux = dx / len
        const uy = dy / len
        const arrowSize = 6 / zoomScale
        const midX = (g.from.x + g.to.x) / 2
        const midY = (g.from.y + g.to.y) / 2
        return (
          <g key={`guide-${i}`}>
            <line
              x1={g.from.x}
              y1={g.from.y}
              x2={g.to.x}
              y2={g.to.y}
              stroke={SNAP_COLOR}
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
            <polygon points={arrowHeadPoints(g.from, -ux, -uy, arrowSize)} fill={SNAP_COLOR} />
            <polygon points={arrowHeadPoints(g.to, ux, uy, arrowSize)} fill={SNAP_COLOR} />
            {g.label && (
              <text
                x={midX}
                y={midY - 6 / zoomScale}
                fontSize={11 / zoomScale}
                fill={SNAP_COLOR}
                textAnchor="middle"
                fontFamily='"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif'
              >
                {g.label}
              </text>
            )}
          </g>
        )
      })}

      {drawZone.vertices.length >= 3 && (
        <polygon points={drawZone.vertices.map((v) => `${v.x},${v.y}`).join(' ')} fill="rgba(201,168,106,0.12)" stroke="none" />
      )}
      {previewVertices.length > 1 && (
        <polyline
          points={previewVertices.map((v) => `${v.x},${v.y}`).join(' ')}
          fill="none"
          stroke="#c9a86a"
          strokeDasharray="6 4"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {drawZone.vertices.map((v, i) => (
        <circle key={i} cx={v.x} cy={v.y} r={4 / zoomScale} fill="#c9a86a" />
      ))}

      {drawLine &&
        (() => {
          const previewLineVertices = drawLine.previewPoint
            ? [...drawLine.vertices, drawLine.previewPoint]
            : drawLine.vertices
          return (
            <>
              {previewLineVertices.length > 1 && (
                <polyline
                  points={previewLineVertices.map((v) => `${v.x},${v.y}`).join(' ')}
                  fill="none"
                  stroke="#c9a86a"
                  strokeDasharray="6 4"
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                />
              )}
              {drawLine.vertices.map((v, i) => (
                <circle key={`dl-${i}`} cx={v.x} cy={v.y} r={4 / zoomScale} fill="#c9a86a" />
              ))}
            </>
          )
        })()}
    </g>
  )
}
