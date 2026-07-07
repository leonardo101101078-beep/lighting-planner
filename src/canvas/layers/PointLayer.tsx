// 燈點：radialGradient 暈圈＋實心圓（§4.2、§4.3#11）。
// 編輯時固定螢幕尺寸：半徑 = basePx / zoomScale。禁用 SVG filter，光暈一律 radialGradient，
// gradient def 每個 fixtureType 一個、id 帶 fixtureTypeId。未指定型號用灰色＋虛線描邊。
// AI 草稿點（§4.3#18）：實心圓半透明（fill-opacity 0.45）＋信心色虛線描邊圈（世界座標，不用
// non-scaling-stroke；圈半徑 = dotR×1.6）；一律靜態屬性、禁用 CSS 動畫（匯出截圖抓幀不可控）。
// 選中點外圈高亮描邊。純讀 store（不含拖曳暫態，拖曳中臨時位置由 OverlayLayer 負責、本層以 hiddenIds 隱藏原點）。
import { useMemo } from 'react'
import { useProjectStore } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'
import { buildDisplayNumbers } from '../../domain/numbering'

const FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif'
const BASE_PX = 7

/** 草稿信心色（§7）：高=綠／中=黃／低=紅。 */
const CONFIDENCE_COLOR: Record<'高' | '中' | '低', string> = {
  高: '#2ECC71',
  中: '#FFE14D',
  低: '#FF4136',
}

export function PointLayer({
  planId,
  zoomScale,
  hiddenIds,
}: {
  planId: string
  zoomScale: number
  hiddenIds: Set<string>
}) {
  const project = useProjectStore((s) => s.project)
  const selection = useUiStore((s) => s.selection)

  const points = useMemo(
    () => project.points.filter((p) => p.planId === planId && !hiddenIds.has(p.id)),
    [project.points, planId, hiddenIds],
  )
  const fixtureById = useMemo(() => new Map(project.fixtureLibrary.map((f) => [f.id, f])), [project.fixtureLibrary])
  const displayNumbers = useMemo(() => buildDisplayNumbers(project), [project])

  const r = BASE_PX / zoomScale
  const glowR = r * 3.4
  const fontSize = 11 / zoomScale

  return (
    <g>
      <defs>
        {project.fixtureLibrary.map((f) => (
          <radialGradient key={f.id} id={`glow-${f.id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={f.dotColor} stopOpacity={0.55} />
            <stop offset="100%" stopColor={f.dotColor} stopOpacity={0} />
          </radialGradient>
        ))}
      </defs>
      {points.map((p) => {
        const fixture = p.fixtureTypeId ? fixtureById.get(p.fixtureTypeId) : undefined
        const isSelected = selection.has(p.id)
        const isDraft = !!p.draft
        const dashed = !fixture
        const label = displayNumbers.get(p.id) ?? ''
        return (
          <g key={p.id} data-id={p.id} data-kind="point">
            {fixture && <circle cx={p.x} cy={p.y} r={glowR} fill={`url(#glow-${fixture.id})`} />}
            <circle
              cx={p.x}
              cy={p.y}
              r={r}
              fill={fixture ? fixture.dotColor : '#555555'}
              fillOpacity={isDraft ? 0.45 : 1}
              stroke={fixture ? 'rgba(0,0,0,0.4)' : '#cccccc'}
              strokeWidth={1 / zoomScale}
              strokeDasharray={dashed ? `${3 / zoomScale} ${2 / zoomScale}` : undefined}
            />
            {isDraft && (
              <circle
                cx={p.x}
                cy={p.y}
                r={r * 1.6}
                fill="none"
                stroke={CONFIDENCE_COLOR[p.draft!.confidence]}
                strokeWidth={1.5 / zoomScale}
                strokeDasharray={`${4 / zoomScale} ${3 / zoomScale}`}
              />
            )}
            {isSelected && (
              <circle cx={p.x} cy={p.y} r={r + 3 / zoomScale} fill="none" stroke="#c9a86a" strokeWidth={2 / zoomScale} />
            )}
            <text x={p.x + r + 3 / zoomScale} y={p.y + fontSize * 0.35} fontSize={fontSize} fill="#e8e0d3" fontFamily={FONT}>
              {label}
            </text>
          </g>
        )
      })}
    </g>
  )
}
