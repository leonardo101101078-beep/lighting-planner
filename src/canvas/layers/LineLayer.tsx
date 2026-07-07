// 線燈：折線＋沿線微光暈墊底＋中點序號/實長標籤（§4.2、§4.3#6、§2.1）。
// 圖層順序：Zone 之上、Point 之下。禁用 SVG filter，光暈一律同色低透明度粗線墊底。
// 選中：外描邊高亮＋每頂點小方形把手（本層自行以 pointerCapture 處理拖曳，
// pointerup 才 commit updateLine，§4.3#3；不經 useSelectDrag，因為那裡只認 project.points）。
// 雙擊線段中點插入頂點。data-id/data-kind="line" 供 CanvasStage 根 handler closest 命中判斷。
import { useMemo, useState } from 'react'
import type { PointerEvent as RPointerEvent, MouseEvent as RMouseEvent } from 'react'
import { useProjectStore } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'
import { buildDisplayNumbers } from '../../domain/numbering'
import { lineLengthCm, formatLength } from '../../domain/lineLength'
import { assignZoneForLine } from '../../domain/zoneAssign'
import { screenToWorld } from '../screenToImage'
import type { LineFixture, XY } from '../../domain/types'

const FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif'

interface DragVertexState {
  lineId: string
  index: number
  pos: XY
}

export function LineLayer({ planId, zoomScale }: { planId: string; zoomScale: number }) {
  const project = useProjectStore((s) => s.project)
  const updateLine = useProjectStore((s) => s.updateLine)
  const selection = useUiStore((s) => s.selection)

  const [dragVertex, setDragVertex] = useState<DragVertexState | null>(null)

  const lines = useMemo(() => project.lines.filter((l) => l.planId === planId), [project.lines, planId])
  const fixtureById = useMemo(() => new Map(project.fixtureLibrary.map((f) => [f.id, f])), [project.fixtureLibrary])
  const displayNumbers = useMemo(() => buildDisplayNumbers(project), [project])
  const plan = project.plans.find((p) => p.id === planId) ?? null
  const zonesOnPlan = useMemo(() => project.zones.filter((z) => z.planId === planId), [project.zones, planId])

  const strokeW = 6 / zoomScale
  const handleSize = 8 / zoomScale
  const midR = 4 / zoomScale
  const fontSize = 11 / zoomScale

  function verticesOf(line: LineFixture): XY[] {
    if (dragVertex && dragVertex.lineId === line.id) {
      return line.vertices.map((v, i) => (i === dragVertex.index ? dragVertex.pos : v))
    }
    return line.vertices
  }

  function commitVertexDrag(lineId: string, finalVertices: XY[]) {
    const zoneId = assignZoneForLine(finalVertices, planId, zonesOnPlan)
    updateLine(lineId, { vertices: finalVertices, zoneId })
  }

  function handleHandlePointerDown(e: RPointerEvent<SVGRectElement>, lineId: string, index: number, current: XY) {
    if (e.button !== 0) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragVertex({ lineId, index, pos: current })
  }

  function handleHandlePointerMove(e: RPointerEvent<SVGRectElement>) {
    if (!dragVertex) return
    const svg = e.currentTarget.ownerSVGElement
    if (!svg) return
    const worldPos = screenToWorld(svg, e.clientX, e.clientY)
    setDragVertex((prevState) => (prevState ? { ...prevState, pos: worldPos } : prevState))
  }

  function handleHandlePointerUp(e: RPointerEvent<SVGRectElement>) {
    if (!dragVertex) return
    e.stopPropagation()
    const line = project.lines.find((l) => l.id === dragVertex.lineId)
    if (line) {
      const finalVertices = line.vertices.map((v, i) => (i === dragVertex.index ? dragVertex.pos : v))
      commitVertexDrag(dragVertex.lineId, finalVertices)
    }
    setDragVertex(null)
  }

  function handleMidpointDoubleClick(e: RMouseEvent, lineId: string, insertAt: number, pos: XY) {
    e.stopPropagation()
    const line = project.lines.find((l) => l.id === lineId)
    if (!line) return
    const nextVertices = [...line.vertices.slice(0, insertAt), pos, ...line.vertices.slice(insertAt)]
    updateLine(lineId, { vertices: nextVertices })
  }

  return (
    <g>
      {lines.map((line) => {
        const fixture = line.fixtureTypeId ? fixtureById.get(line.fixtureTypeId) : undefined
        const isSelected = selection.has(line.id)
        const verts = verticesOf(line)
        const points = verts.map((v) => `${v.x},${v.y}`).join(' ')
        const color = fixture ? fixture.dotColor : '#888888'
        const label = displayNumbers.get(line.id) ?? ''
        const mid = verts.length > 0 ? verts[Math.floor(verts.length / 2)] : null
        const lenCm = plan ? lineLengthCm(line, plan) : null
        const estimated = plan?.sourceGrade === 'photo'
        const lengthText = formatLength(lenCm, estimated)

        return (
          <g key={line.id} data-id={line.id} data-kind="line">
            {/* 沿線微光暈：同色低透明度粗線墊底，禁 filter（有型號才畫，未指定型號比照燈點不畫暈） */}
            {fixture && (
              <polyline
                points={points}
                fill="none"
                stroke={color}
                strokeWidth={strokeW * 2.6}
                strokeOpacity={0.22}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {/* 選中外描邊高亮 */}
            {isSelected && (
              <polyline
                points={points}
                fill="none"
                stroke="#c9a86a"
                strokeWidth={strokeW + 4 / zoomScale}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <polyline
              points={points}
              fill="none"
              stroke={color}
              strokeWidth={strokeW}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={fixture ? undefined : `${6 / zoomScale} ${4 / zoomScale}`}
            />
            {mid && (
              <text
                x={mid.x}
                y={mid.y - 8 / zoomScale}
                fontSize={fontSize}
                fill="#e8e0d3"
                textAnchor="middle"
                fontFamily={FONT}
              >
                {label}　{lengthText}
              </text>
            )}
            {isSelected &&
              verts.slice(0, -1).map((v, i) => {
                const next = verts[i + 1]
                const mx = (v.x + next.x) / 2
                const my = (v.y + next.y) / 2
                return (
                  <circle
                    key={`mid-${i}`}
                    cx={mx}
                    cy={my}
                    r={midR}
                    fill="rgba(201,168,106,0.5)"
                    stroke="#c9a86a"
                    strokeWidth={1 / zoomScale}
                    onDoubleClick={(e) => handleMidpointDoubleClick(e, line.id, i + 1, { x: mx, y: my })}
                  />
                )
              })}
            {isSelected &&
              verts.map((v, i) => (
                <rect
                  key={`handle-${i}`}
                  x={v.x - handleSize / 2}
                  y={v.y - handleSize / 2}
                  width={handleSize}
                  height={handleSize}
                  fill="#c9a86a"
                  stroke="#1f1c18"
                  strokeWidth={1 / zoomScale}
                  onPointerDown={(e) => handleHandlePointerDown(e, line.id, i, v)}
                  onPointerMove={handleHandlePointerMove}
                  onPointerUp={handleHandlePointerUp}
                />
              ))}
          </g>
        )
      })}
    </g>
  )
}
