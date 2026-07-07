// 右欄：依 uiStore.selection 切換顯示點/多點/區屬性。線/迴路屬後續階段（P4/P5），先留 TODO。
import { buildDisplayNumbers } from '../domain/numbering'
import { zonePing } from '../domain/calibration'
import { useProjectStore } from '../store/projectStore'
import { useUiStore } from '../store/uiStore'

export function PropertyPanel() {
  const project = useProjectStore((s) => s.project)
  const updatePoint = useProjectStore((s) => s.updatePoint)
  const removeElements = useProjectStore((s) => s.removeElements)
  const updateZone = useProjectStore((s) => s.updateZone)
  const removeZone = useProjectStore((s) => s.removeZone)

  const selection = useUiStore((s) => s.selection)
  const clearSelection = useUiStore((s) => s.clearSelection)

  const selectedIds = Array.from(selection)
  const selectedPoints = project.points.filter((p) => selection.has(p.id))
  const selectedZones = project.zones.filter((z) => selection.has(z.id))

  if (selection.size === 0) {
    return (
      <div className="property-panel">
        <div className="property-panel__empty">尚未選取任何元素</div>
      </div>
    )
  }

  // 單一區
  if (selection.size === 1 && selectedZones.length === 1) {
    const zone = selectedZones[0]
    const plan = project.plans.find((p) => p.id === zone.planId) ?? null
    const ping = plan ? zonePing(zone, plan) : { value: null, estimated: false, overridden: false }
    // 【規格未定義、自行決定】overridden（手填）與 estimated（翻拍圖 [估]）同時成立時，
    // 手填視為使用者明確輸入的準確值，優先顯示「手填」而非 [估]。
    const pingText =
      ping.value == null
        ? '未校準'
        : ping.overridden
          ? `${ping.value.toFixed(1)} 坪（手填）`
          : ping.estimated
            ? `[估]${ping.value.toFixed(1)} 坪`
            : `${ping.value.toFixed(1)} 坪`
    return (
      <div className="property-panel">
        <div className="property-panel__section">
          <div className="property-panel__section-title">分區屬性</div>
          <div className="field">
            <span className="field-label">代號 code</span>
            <input className="input" value={zone.code} onChange={(e) => updateZone(zone.id, { code: e.target.value })} />
          </div>
          <div className="field">
            <span className="field-label">名稱 name</span>
            <input className="input" value={zone.name} onChange={(e) => updateZone(zone.id, { name: e.target.value })} />
          </div>
          <div className="field">
            <span className="field-label">天花深度 ceilingDepthCm</span>
            <input
              className="input"
              type="number"
              value={zone.ceilingDepthCm ?? ''}
              onChange={(e) =>
                updateZone(zone.id, { ceilingDepthCm: e.target.value === '' ? undefined : Number(e.target.value) })
              }
            />
          </div>
          <div className="field">
            <span className="field-label">坪數手動覆蓋 areaOverridePing</span>
            <input
              className="input"
              type="number"
              value={zone.areaOverridePing ?? ''}
              onChange={(e) =>
                updateZone(zone.id, { areaOverridePing: e.target.value === '' ? undefined : Number(e.target.value) })
              }
            />
          </div>
          <div className="field">
            <span className="field-label">坪數</span>
            <div className="property-panel__row">{pingText}</div>
          </div>
          <div className="field">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={zone.excluded}
                onChange={(e) => updateZone(zone.id, { excluded: e.target.checked })}
              />
              排除區（預設不進匯出）
            </label>
          </div>
          <div className="field">
            <span className="field-label">色塊 color</span>
            <input className="input" type="color" value={zone.color} onChange={(e) => updateZone(zone.id, { color: e.target.value })} />
          </div>
          <button
            type="button"
            className="btn btn-danger btn-block"
            onClick={() => {
              if (!confirm(`確定刪除分區「${zone.code} ${zone.name}」？區內點位將移入未分區桶。`)) return
              removeZone(zone.id)
              clearSelection()
            }}
          >
            刪除分區
          </button>
        </div>
      </div>
    )
  }

  // 全部選取都是點：單一點 / 多點
  if (selectedPoints.length === selection.size && selectedPoints.length >= 1) {
    if (selectedPoints.length === 1) {
      const point = selectedPoints[0]
      const seq = buildDisplayNumbers(project).get(point.id) ?? '—'
      return (
        <div className="property-panel">
          <div className="property-panel__section">
            <div className="property-panel__section-title">點位屬性</div>
            <div className="property-panel__row">
              序號：{seq}　位置：({point.x.toFixed(0)}, {point.y.toFixed(0)})
            </div>
            <div className="field">
              <span className="field-label">燈型</span>
              <select
                className="select"
                value={point.fixtureTypeId ?? ''}
                onChange={(e) => updatePoint(point.id, { fixtureTypeId: e.target.value || null })}
              >
                <option value="">未指定型號</option>
                {project.fixtureLibrary.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.series} {f.styleName}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <span className="field-label">備註 note</span>
              <input
                className="input"
                value={point.note ?? ''}
                onChange={(e) => updatePoint(point.id, { note: e.target.value })}
              />
            </div>
            <div className="field">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={point.zoneIdLocked ?? false}
                  onChange={(e) => updatePoint(point.id, { zoneIdLocked: e.target.checked })}
                />
                鎖定歸區
              </label>
            </div>
            <button
              type="button"
              className="btn btn-danger btn-block"
              onClick={() => {
                removeElements([point.id])
                clearSelection()
              }}
            >
              刪除
            </button>
          </div>
        </div>
      )
    }

    // 多點
    return (
      <div className="property-panel">
        <div className="property-panel__section">
          <div className="property-panel__section-title">已選 {selectedPoints.length} 個</div>
          <div className="field">
            <span className="field-label">批次換型</span>
            <select
              className="select"
              defaultValue=""
              onChange={(e) => {
                if (!e.target.value) return
                const fixtureTypeId = e.target.value
                for (const p of selectedPoints) updatePoint(p.id, { fixtureTypeId })
              }}
            >
              <option value="">請選擇燈型套用至全部選取</option>
              {project.fixtureLibrary.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.series} {f.styleName}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn btn-danger btn-block"
            onClick={() => {
              removeElements(selectedIds)
              clearSelection()
            }}
          >
            刪除選取
          </button>
        </div>
      </div>
    )
  }

  // 規格未定義：混合類型（含線/迴路/標註）選取。線/迴路屬性面板為後續階段（P4/P5），暫以提示代替。
  return (
    <div className="property-panel">
      <div className="property-panel__empty">
        已選 {selection.size} 個（含線燈／迴路／標註或混合類型）
      </div>
      <div className="property-panel__todo">
        TODO：線燈／迴路屬性面板留待 P4/P5 階段實作。
      </div>
    </div>
  )
}
