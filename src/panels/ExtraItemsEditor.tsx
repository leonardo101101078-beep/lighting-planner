// 報價附加項對話框 — 遙控器/優惠負扣/追加客製等非點位報價列（設計書 §5 ExtraItemsEditor）。
// 直接 add/update/removeExtraItem 寫 store，無需儲存鈕。
import type { ExtraItem } from '../domain/types'
import { useProjectStore } from '../store/projectStore'

interface Props {
  open: boolean
  onClose: () => void
}

function ExtraItemRow({
  item,
  onUpdate,
  onRemove,
}: {
  item: ExtraItem
  onUpdate: (patch: Partial<ExtraItem>) => void
  onRemove: () => void
}) {
  const negative = item.qty < 0
  const needsReason = negative && !(item.note ?? '').trim()

  return (
    <tr style={{ background: negative ? 'rgba(209, 106, 95, 0.12)' : undefined, borderTop: '1px solid var(--border)' }}>
      <td style={{ padding: '4px 6px' }}>
        <input className="input" value={item.name} onChange={(e) => onUpdate({ name: e.target.value })} />
      </td>
      <td style={{ padding: '4px 6px' }}>
        <input
          className="input"
          type="number"
          value={item.qty}
          onChange={(e) => onUpdate({ qty: Number(e.target.value) })}
        />
      </td>
      <td style={{ padding: '4px 6px' }}>
        <input className="input" value={item.unit} onChange={(e) => onUpdate({ unit: e.target.value })} />
      </td>
      <td style={{ padding: '4px 6px' }}>
        <input
          className="input"
          type="number"
          value={item.unitPrice ?? ''}
          onChange={(e) => onUpdate({ unitPrice: e.target.value === '' ? undefined : Number(e.target.value) })}
        />
      </td>
      <td style={{ padding: '4px 6px' }}>
        <input className="input" value={item.note ?? ''} onChange={(e) => onUpdate({ note: e.target.value })} />
        {needsReason && (
          <div style={{ fontSize: 10, color: 'var(--warn)', marginTop: 2 }}>負數列請補原因</div>
        )}
      </td>
      <td style={{ padding: '4px 6px' }}>
        <button type="button" className="btn btn-danger btn-sm" onClick={onRemove}>
          ×
        </button>
      </td>
    </tr>
  )
}

export function ExtraItemsEditor({ open, onClose }: Props) {
  const extraItems = useProjectStore((s) => s.project.extraItems)
  const addExtraItem = useProjectStore((s) => s.addExtraItem)
  const updateExtraItem = useProjectStore((s) => s.updateExtraItem)
  const removeExtraItem = useProjectStore((s) => s.removeExtraItem)

  if (!open) return null

  function handleAdd() {
    addExtraItem({ id: crypto.randomUUID(), name: '', qty: 1, unit: '式', note: '' })
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" style={{ width: 720 }} onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <span className="dialog-title">報價附加項</span>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            關閉
          </button>
        </div>

        <p style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 10 }}>
          遙控器／優惠負扣／追加客製等非點位報價列；數量可填負數（成交後扣除列）。
        </p>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ textAlign: 'left', color: 'var(--text-dim)' }}>
              <th style={{ padding: '4px 6px' }}>品名</th>
              <th style={{ padding: '4px 6px', width: 80 }}>數量</th>
              <th style={{ padding: '4px 6px', width: 70 }}>單位</th>
              <th style={{ padding: '4px 6px', width: 100 }}>單價</th>
              <th style={{ padding: '4px 6px' }}>備註</th>
              <th style={{ padding: '4px 6px', width: 32 }} />
            </tr>
          </thead>
          <tbody>
            {extraItems.map((item) => (
              <ExtraItemRow
                key={item.id}
                item={item}
                onUpdate={(patch) => updateExtraItem(item.id, patch)}
                onRemove={() => removeExtraItem(item.id)}
              />
            ))}
          </tbody>
        </table>

        {extraItems.length === 0 && <div className="fixture-palette__empty">尚無附加項</div>}

        <div style={{ marginTop: 10 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={handleAdd}>
            ＋新增一列
          </button>
        </div>
      </div>
    </div>
  )
}
