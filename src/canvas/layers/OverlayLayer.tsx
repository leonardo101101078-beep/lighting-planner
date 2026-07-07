// Overlay：選取框／繪製預覽線／拖曳中的臨時位置圓點。全部 pointer-events:none，
// 獨立 <g data-export-exclude>，供後續 PNG 匯出克隆 svg 時剔除本層。框線用 non-scaling-stroke。
import { useProjectStore } from '../../store/projectStore'
import type { XY } from '../../domain/types'

export function OverlayLayer({
  zoomScale,
  marqueeRect,
  dragPreview,
  drawZone,
}: {
  zoomScale: number
  marqueeRect: { x0: number; y0: number; x1: number; y1: number } | null
  dragPreview: Map<string, XY> | null
  drawZone: { vertices: XY[]; previewPoint: XY | null }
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
    </g>
  )
}
