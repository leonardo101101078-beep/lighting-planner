// 迴路連線層（§4.2：圖層順序＝區域之上、線燈之下；§4.3#16：連線＝成員最近鄰排序折線）。
// 虛線＋迴路色、寬 2/zoomScale、pointer-events:none（純視覺，不參與命中判斷，不掛 data-id）。
import { useMemo } from 'react'
import { useProjectStore } from '../../store/projectStore'
import { nearestNeighborOrder, memberAnchor } from '../../domain/circuits'
import type { XY } from '../../domain/types'

export function CircuitLayer({ planId, zoomScale }: { planId: string; zoomScale: number }) {
  const project = useProjectStore((s) => s.project)
  const circuits = project.circuits

  // 成員所屬樓層查表：點/線各自的 planId。
  const memberPlanId = useMemo(() => {
    const map = new Map<string, string>()
    for (const p of project.points) map.set(p.id, p.planId)
    for (const l of project.lines) map.set(l.id, l.planId)
    return map
  }, [project.points, project.lines])

  return (
    <g pointerEvents="none">
      {circuits.map((circuit) => {
        // 【規格未定義、自行決定】成員跨樓層時只畫當前 planId 樓層上的成員段：
        // 迴路成員可能橫跨多個樓層，但畫布一次只顯示一層，把不同樓層的錨點連在一起
        // 會畫出無意義的長線；故每層只取屬於該層的成員各自排序連線。
        const idsOnPlan = circuit.memberIds.filter((id) => memberPlanId.get(id) === planId)
        const anchors: XY[] = []
        for (const id of idsOnPlan) {
          const anchor = memberAnchor(id, project)
          if (anchor) anchors.push(anchor)
        }
        if (anchors.length < 2) return null
        const order = nearestNeighborOrder(anchors)
        const points = order.map((i) => `${anchors[i].x},${anchors[i].y}`).join(' ')
        return (
          <polyline
            key={circuit.id}
            points={points}
            fill="none"
            stroke={circuit.color}
            strokeWidth={2 / zoomScale}
            strokeDasharray={`${8 / zoomScale} ${5 / zoomScale}`}
          />
        )
      })}
    </g>
  )
}
