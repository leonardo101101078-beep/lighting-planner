// 專案資訊表單對話框 — 封面/報價單資料源。變更即 setMeta，無需儲存鈕。
import { useProjectStore } from '../store/projectStore'

interface Props {
  open: boolean
  onClose: () => void
}

const CONTROL_NEED_OPTIONS = ['', '遙控調色', '開關切色', '不需調色']

export function MetaForm({ open, onClose }: Props) {
  const meta = useProjectStore((s) => s.project.meta)
  const setMeta = useProjectStore((s) => s.setMeta)

  if (!open) return null

  const recipient = meta.recipient ?? { name: '', address: '', phone: '' }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <span className="dialog-title">專案資訊</span>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            關閉
          </button>
        </div>

        <div className="meta-form__grid">
          <div className="field">
            <span className="field-label">客戶姓名 customerName</span>
            <input
              className="input"
              value={meta.customerName}
              onChange={(e) => setMeta({ customerName: e.target.value })}
            />
          </div>
          <div className="field">
            <span className="field-label">承辦人 handler</span>
            <input className="input" value={meta.handler} onChange={(e) => setMeta({ handler: e.target.value })} />
          </div>
          <div className="field">
            <span className="field-label">燈材方案版本 versionN</span>
            <input
              className="input"
              type="number"
              value={meta.versionN}
              onChange={(e) => setMeta({ versionN: Number(e.target.value) })}
            />
          </div>
          <div className="field">
            <span className="field-label">交付日期 deliveryDateISO</span>
            <input
              className="input"
              type="date"
              value={meta.deliveryDateISO}
              onChange={(e) => setMeta({ deliveryDateISO: e.target.value })}
            />
          </div>

          <div className="field meta-form__full">
            <span className="field-label">基本需求 basicRequirements（一行一條）</span>
            <textarea
              className="textarea"
              value={meta.basicRequirements.join('\n')}
              onChange={(e) => setMeta({ basicRequirements: e.target.value.split('\n') })}
            />
          </div>
          <div className="field meta-form__full">
            <span className="field-label">方案建議 proposalPoints（一行一條）</span>
            <textarea
              className="textarea"
              value={meta.proposalPoints.join('\n')}
              onChange={(e) => setMeta({ proposalPoints: e.target.value.split('\n') })}
            />
          </div>

          <div className="field">
            <span className="field-label">預算 budget</span>
            <input className="input" value={meta.budget ?? ''} onChange={(e) => setMeta({ budget: e.target.value })} />
          </div>
          <div className="field">
            <span className="field-label">調控需求 controlNeed</span>
            <select
              className="select"
              value={meta.controlNeed ?? ''}
              onChange={(e) => setMeta({ controlNeed: e.target.value || undefined })}
            >
              {CONTROL_NEED_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o === '' ? '（未設定）' : o}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="field-label">報價有效天數 quoteValidDays</span>
            <input
              className="input"
              type="number"
              value={meta.quoteValidDays ?? ''}
              onChange={(e) =>
                setMeta({ quoteValidDays: e.target.value === '' ? undefined : Number(e.target.value) })
              }
            />
          </div>

          <div className="field meta-form__full">
            <span className="field-label">收件資訊 recipient</span>
            <div className="meta-form__recipient">
              <input
                className="input"
                placeholder="姓名"
                value={recipient.name}
                onChange={(e) => setMeta({ recipient: { ...recipient, name: e.target.value } })}
              />
              <input
                className="input"
                placeholder="地址"
                value={recipient.address}
                onChange={(e) => setMeta({ recipient: { ...recipient, address: e.target.value } })}
              />
              <input
                className="input"
                placeholder="電話"
                value={recipient.phone}
                onChange={(e) => setMeta({ recipient: { ...recipient, phone: e.target.value } })}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
