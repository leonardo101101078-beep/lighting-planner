// 下欄：當前樓層分區卡片列 + 未分區桶 + 全案總覽。
import { zoneLumen, projectTotals } from '../domain/lumen'
import { useProjectStore } from '../store/projectStore'
import { useUiStore } from '../store/uiStore'

export function BottomBar() {
  const project = useProjectStore((s) => s.project)
  const currentPlanId = useUiStore((s) => s.currentPlanId)

  const zonesOnPlan = project.zones.filter((z) => z.planId === currentPlanId)
  const unzonedCount = project.points.filter((p) => p.planId === currentPlanId && p.zoneId === null).length
  const totalPoints = project.points.length
  const totals = projectTotals(project)

  return (
    <div className="bottom-bar">
      <div className="bottom-bar__zones">
        {zonesOnPlan.map((zone) => {
          const count = project.points.filter((p) => p.zoneId === zone.id).length
          return (
            <div key={zone.id} className={'zone-card' + (zone.excluded ? ' zone-card--excluded' : '')}>
              <div className="zone-card__name">
                {zone.code} {zone.name}
                {zone.excluded && <span className="badge badge-warn" style={{ marginLeft: 6 }}>排除</span>}
              </div>
              <div className="zone-card__count">燈數：{count}</div>
              <div className="zone-card__count">Σ流明：{zoneLumen(zone, project).toFixed(0)} lm</div>
            </div>
          )
        })}

        <div className={'unzoned-card' + (unzonedCount > 0 ? ' unzoned-card--warn' : '')}>
          <div className="zone-card__name">未分區桶</div>
          <div className="zone-card__count">燈數：{unzonedCount}</div>
        </div>
      </div>

      <div className="bottom-bar__summary">
        <div className="summary-item">
          <span className="summary-label">總點數</span>
          <span className="summary-value">{totalPoints}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">總坪數</span>
          <span className="summary-value">
            {totals.totalPing == null ? '未校準' : `${totals.totalPing.toFixed(1)} 坪`}
          </span>
        </div>
        <div className="summary-item">
          <span className="summary-label">總功率</span>
          <span className="summary-value">{totals.totalWatt.toFixed(0)} W</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">
            總流明 <span style={{ fontWeight: 400 }}>（參考值）</span>
          </span>
          <span className="summary-value">{totals.totalLumen.toFixed(0)} lm</span>
        </div>
      </div>
    </div>
  )
}
