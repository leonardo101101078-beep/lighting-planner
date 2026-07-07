// 區域半透明色塊＋名稱（§4.2）。excluded 區用灰色斜線感（低飽和）＋「排除」字樣。
// data-kind="zone" 可被 select 工具點選（事件委派於 CanvasStage 根節點 closest('[data-id]') 判命中）。
import { useMemo } from 'react'
import { useProjectStore } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'
import { bbox } from '../../domain/geometry'

const FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif'

export function ZoneLayer({ planId, zoomScale }: { planId: string; zoomScale: number }) {
  const zones = useProjectStore((s) => s.project.zones)
  const selection = useUiStore((s) => s.selection)
  const list = useMemo(() => zones.filter((z) => z.planId === planId), [zones, planId])

  return (
    <g>
      <defs>
        <pattern id="zone-excluded-hatch" width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width={16} height={16} fill="rgba(140,140,140,0.10)" />
          <line x1={0} y1={0} x2={0} y2={16} stroke="rgba(190,190,190,0.35)" strokeWidth={4} />
        </pattern>
      </defs>
      {list.map((zone) => {
        const isSelected = selection.has(zone.id)
        const box = zone.polygon.length > 0 ? bbox(zone.polygon) : null
        const points = zone.polygon.map((p) => `${p.x},${p.y}`).join(' ')
        const strokeW = (isSelected ? 2.5 : 1.5) / zoomScale
        const fontSize = 13 / zoomScale
        return (
          <g key={zone.id} data-id={zone.id} data-kind="zone">
            <polygon
              points={points}
              fill={zone.excluded ? 'url(#zone-excluded-hatch)' : zone.color}
              fillOpacity={zone.excluded ? 1 : 0.18}
              stroke={isSelected ? '#c9a86a' : zone.color}
              strokeWidth={strokeW}
            />
            {box && (
              <text
                x={(box.minX + box.maxX) / 2}
                y={box.minY - 6 / zoomScale}
                fontSize={fontSize}
                fill={zone.excluded ? '#a0a0a0' : '#e8e0d3'}
                textAnchor="middle"
                fontFamily={FONT}
              >
                {zone.code} {zone.name}
                {zone.excluded ? '（排除）' : ''}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}
