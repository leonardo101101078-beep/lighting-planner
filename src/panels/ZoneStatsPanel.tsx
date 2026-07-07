// 右欄：當前樓層各區流明統計（§5 右欄「區統計(流明)」）。零 props，之後由 App 組進右欄。
// 流明為業界參考值（§8.2），本面板標題與相關數值一律標註「參考值」。
import { zonePing, type ZonePing } from '../domain/calibration'
import { zoneAchievement } from '../domain/lumen'
import { useProjectStore } from '../store/projectStore'
import { useUiStore } from '../store/uiStore'

// 【規格未定義、自行決定】達成率條狀顏色閾值與呈現方式：
//   <80%  紅（偏暗，達成不足）
//   80–120% 綠（達標區間）
//   >120% 黃並加註「可能過亮」
// 條狀視覺寬度上限設 150%（超過不再加長，避免極端值撐爆版面），純視覺處理不影響 pct 數值本身。
const BAR_VISUAL_CAP_PCT = 150

function achievementColor(pct: number): string {
  if (pct < 80) return 'var(--danger)'
  if (pct <= 120) return '#5fae6f'
  return 'var(--warn)'
}

/** 坪數顯示文字，沿用 zonePing 的 [估]／手填規則（同 PropertyPanel 邏輯）。 */
function pingText(ping: ZonePing): string {
  if (ping.value == null) return '未校準'
  const val = ping.value.toFixed(1)
  if (ping.overridden) return `${val} 坪（手填）`
  if (ping.estimated) return `[估]${val} 坪`
  return `${val} 坪`
}

export function ZoneStatsPanel() {
  const project = useProjectStore((s) => s.project)
  const currentPlanId = useUiStore((s) => s.currentPlanId)

  const zonesOnPlan = project.zones.filter((z) => z.planId === currentPlanId)

  return (
    <div className="property-panel__section">
      <div className="property-panel__section-title">
        區統計{' '}
        <span style={{ fontSize: 10, color: 'var(--text-dim)', fontWeight: 400 }}>（流明為參考值）</span>
      </div>

      {zonesOnPlan.length === 0 && <div className="property-panel__row">此樓層尚無分區</div>}

      {zonesOnPlan.map((zone) => {
        const plan = project.plans.find((p) => p.id === zone.planId) ?? null
        const ping = plan ? zonePing(zone, plan) : { value: null, estimated: false, overridden: false }
        const count = project.points.filter((p) => p.zoneId === zone.id).length
        const { lumen, standard, pct } = zoneAchievement(zone, project)
        const barPct = pct == null ? 0 : Math.min(pct, BAR_VISUAL_CAP_PCT)

        return (
          <div
            key={zone.id}
            style={{ marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid var(--border)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text)' }}>
              <span>
                {zone.code} {zone.name}
              </span>
              <span style={{ color: 'var(--text-dim)' }}>燈數 {count}</span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 2 }}>
              坪數：{pingText(ping)}　Σ流明：{lumen.toFixed(0)} lm
            </div>

            {standard == null ? (
              <span className="badge badge-warn" style={{ marginTop: 4, display: 'inline-block' }}>
                未對應房型
              </span>
            ) : pct == null ? (
              <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>
                標準 {standard.matched} {standard.lmPerPing}lm/坪　達成率：未校準
              </div>
            ) : (
              <>
                <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>
                  標準 {standard.matched} {standard.lmPerPing}lm/坪　達成率：{pct.toFixed(0)}%
                  {pct > 120 && (
                    <span className="badge badge-warn" style={{ marginLeft: 6 }}>
                      可能過亮
                    </span>
                  )}
                </div>
                <div
                  style={{
                    height: 6,
                    background: 'var(--panel-raised)',
                    borderRadius: 3,
                    marginTop: 4,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      height: '100%',
                      width: `${(barPct / BAR_VISUAL_CAP_PCT) * 100}%`,
                      background: achievementColor(pct),
                    }}
                  />
                </div>
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}
