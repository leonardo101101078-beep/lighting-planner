// 右欄：迴路成組／清單／展開成員調順序／解散（設計書 §4.3#16、§5「迴路清單(功率)」）。
// 零 props，全吃 store；之後由 Fable 組進右欄版面（不動 PropertyPanel）。
//
// 【規格未定義、自行決定】連線繪製與面板調順序的關係：
// CircuitLayer 畫連線永遠對成員錨點跑 nearestNeighborOrder 現算（§4.3#16 明定「不用選取順序」），
// 所以本面板的上移/下移鈕**不影響連線畫法**，只改變 circuit.memberIds 的儲存順序——
// 該順序供本面板成員清單顯示、以及未來若有報表/文字列出迴路成員時使用。
import { useState } from 'react'
import { buildDisplayNumbers } from '../domain/numbering'
import { circuitPower } from '../domain/circuits'
import type { Circuit } from '../domain/types'
import { useProjectStore } from '../store/projectStore'
import { useUiStore } from '../store/uiStore'

/** 色輪取色：以黃金角分佈色相，讓依序建立的迴路顏色彼此可分辨（規格未定義取色演算法，選最簡做法）。 */
function nextCircuitColor(existingCount: number): string {
  const hue = (existingCount * 137.508) % 360
  return `hsl(${hue.toFixed(0)}, 70%, 55%)`
}

/** 迴路名稱自動遞增：取現有「迴路N」中最大的 N 再 +1，避免刪除後編號回收撞名。 */
function nextCircuitName(circuits: Circuit[]): string {
  let max = 0
  for (const c of circuits) {
    const m = /^迴路(\d+)$/.exec(c.name)
    if (m) max = Math.max(max, Number(m[1]))
  }
  return `迴路${max + 1}`
}

export function CircuitPanel() {
  const project = useProjectStore((s) => s.project)
  const addCircuit = useProjectStore((s) => s.addCircuit)
  const updateCircuit = useProjectStore((s) => s.updateCircuit)
  const removeCircuit = useProjectStore((s) => s.removeCircuit)
  const selection = useUiStore((s) => s.selection)
  const showToast = useUiStore((s) => s.showToast)

  const [expanded, setExpanded] = useState<Set<string>>(new Set())

  const pointIds = new Set(project.points.map((p) => p.id))
  const lineIds = new Set(project.lines.map((l) => l.id))
  // 迴路成員只能是點/線；選取內混雜的區域/標註 id 不計入
  const selectableMemberIds = Array.from(selection).filter((id) => pointIds.has(id) || lineIds.has(id))
  const canGroup = selectableMemberIds.length >= 2

  const displayNumbers = buildDisplayNumbers(project)

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleGroup() {
    if (!canGroup) return
    const circuit: Circuit = {
      id: crypto.randomUUID(),
      name: nextCircuitName(project.circuits),
      color: nextCircuitColor(project.circuits.length),
      memberIds: selectableMemberIds,
    }
    addCircuit(circuit)
    showToast('info', `已建立「${circuit.name}」（${circuit.memberIds.length} 個成員）`)
  }

  function moveMember(circuitId: string, memberIds: string[], index: number, dir: -1 | 1) {
    const target = index + dir
    if (target < 0 || target >= memberIds.length) return
    const next = [...memberIds]
    ;[next[index], next[target]] = [next[target], next[index]]
    updateCircuit(circuitId, { memberIds: next })
  }

  function removeMember(circuitId: string, memberIds: string[], id: string) {
    updateCircuit(circuitId, { memberIds: memberIds.filter((m) => m !== id) })
  }

  return (
    <div className="property-panel__section">
      <div className="property-panel__section-title">迴路</div>
      <button type="button" className="btn btn-sm btn-primary btn-block" disabled={!canGroup} onClick={handleGroup}>
        將目前選取成組（{selectableMemberIds.length}）
      </button>

      {project.circuits.length === 0 && (
        <div className="property-panel__row" style={{ marginTop: 8 }}>
          尚無迴路
        </div>
      )}

      {project.circuits.map((circuit) => {
        const power = circuitPower(circuit, project)
        const isExpanded = expanded.has(circuit.id)
        return (
          <div
            key={circuit.id}
            className="field"
            style={{ borderTop: '1px solid var(--border)', paddingTop: 8, marginTop: 8 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                className="input"
                type="color"
                value={circuit.color}
                onChange={(e) => updateCircuit(circuit.id, { color: e.target.value })}
              />
              <input
                className="input"
                style={{ flex: 1 }}
                value={circuit.name}
                onChange={(e) => updateCircuit(circuit.id, { name: e.target.value })}
              />
            </div>
            <div className="property-panel__row" style={{ marginTop: 4, marginBottom: 4 }}>
              成員 {circuit.memberIds.length} 個　總功率 {power.toFixed(0)}W
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="btn btn-sm" onClick={() => toggleExpand(circuit.id)}>
                {isExpanded ? '收合成員' : '展開成員'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  removeCircuit(circuit.id)
                  setExpanded((prev) => {
                    const next = new Set(prev)
                    next.delete(circuit.id)
                    return next
                  })
                }}
              >
                解散
              </button>
            </div>

            {isExpanded && (
              <div style={{ marginTop: 6 }}>
                {circuit.memberIds.map((memberId, index) => {
                  const label = displayNumbers.get(memberId)
                  if (!label) return null // 成員已刪除（找不到顯示序號），略過不顯示
                  return (
                    <div
                      key={memberId}
                      style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, marginBottom: 4 }}
                    >
                      <span style={{ flex: 1 }}>{label}</span>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={index === 0}
                        onClick={() => moveMember(circuit.id, circuit.memberIds, index, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={index === circuit.memberIds.length - 1}
                        onClick={() => moveMember(circuit.id, circuit.memberIds, index, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => removeMember(circuit.id, circuit.memberIds, memberId)}
                      >
                        移除
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
