// 燈具庫 CRUD 對話框 + JSON 匯入匯出。
import { useState } from 'react'
import type { ChangeEvent } from 'react'
import type { FixtureType } from '../domain/types'
import { useProjectStore } from '../store/projectStore'
import { useUiStore } from '../store/uiStore'

interface Props {
  open: boolean
  onClose: () => void
}

const SHAPES: FixtureType['shape'][] = ['point', 'line', 'square']
const BEAM_TYPES: NonNullable<FixtureType['beamType']>[] = ['集中型', '擴散型', '聚光型']
const COLOR_CONTROLS: FixtureType['colorControl'][] = ['遙控調色', '開關切色', '固定色溫']
const SALE_UNITS: FixtureType['saleUnit'][] = ['只', '包', '式']

// 表單內數值型欄位一律用字串暫存，避免輸入中被 controlled input 打斷。
interface FormState {
  shape: FixtureType['shape']
  series: string
  styleName: string
  holeMm: string
  watt: string
  lumen: string
  beamAngle: string
  beamType: '' | NonNullable<FixtureType['beamType']>
  colorControl: FixtureType['colorControl']
  minCeilingDepthCm: string
  dotColor: string
  saleUnit: FixtureType['saleUnit']
  packLengthM: string
  unitPrice: string
  notCharged: boolean
  imageDataUrl: string
}

const BLANK_FORM: FormState = {
  shape: 'point',
  series: '',
  styleName: '',
  holeMm: '',
  watt: '',
  lumen: '',
  beamAngle: '',
  beamType: '',
  colorControl: '開關切色',
  minCeilingDepthCm: '',
  dotColor: '#c9a86a',
  saleUnit: '只',
  packLengthM: '',
  unitPrice: '',
  notCharged: false,
  imageDataUrl: '',
}

function toForm(f: FixtureType): FormState {
  return {
    shape: f.shape,
    series: f.series,
    styleName: f.styleName,
    holeMm: f.holeMm != null ? String(f.holeMm) : '',
    watt: String(f.watt),
    lumen: String(f.lumen),
    beamAngle: f.beamAngle != null ? String(f.beamAngle) : '',
    beamType: f.beamType ?? '',
    colorControl: f.colorControl,
    minCeilingDepthCm: String(f.minCeilingDepthCm),
    dotColor: f.dotColor,
    saleUnit: f.saleUnit,
    packLengthM: f.packLengthM != null ? String(f.packLengthM) : '',
    unitPrice: f.unitPrice != null ? String(f.unitPrice) : '',
    notCharged: f.notCharged ?? false,
    imageDataUrl: f.imageDataUrl ?? '',
  }
}

function isFixtureTypeArray(v: unknown): v is FixtureType[] {
  if (!Array.isArray(v)) return false
  return v.every((raw) => {
    if (!raw || typeof raw !== 'object') return false
    const it = raw as Record<string, unknown>
    return (
      typeof it.id === 'string' &&
      SHAPES.includes(it.shape as FixtureType['shape']) &&
      typeof it.series === 'string' &&
      typeof it.styleName === 'string' &&
      typeof it.watt === 'number' &&
      typeof it.lumen === 'number' &&
      COLOR_CONTROLS.includes(it.colorControl as FixtureType['colorControl']) &&
      typeof it.minCeilingDepthCm === 'number' &&
      typeof it.dotColor === 'string' &&
      SALE_UNITS.includes(it.saleUnit as FixtureType['saleUnit'])
    )
  })
}

export function LibraryManager({ open, onClose }: Props) {
  const fixtureLibrary = useProjectStore((s) => s.project.fixtureLibrary)
  const addFixtureType = useProjectStore((s) => s.addFixtureType)
  const updateFixtureType = useProjectStore((s) => s.updateFixtureType)
  const removeFixtureType = useProjectStore((s) => s.removeFixtureType)
  const replaceFixtureLibrary = useProjectStore((s) => s.replaceFixtureLibrary)
  const showToast = useUiStore((s) => s.showToast)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<FormState>(BLANK_FORM)

  if (!open) return null

  function patchForm(patch: Partial<FormState>) {
    setForm((f) => ({ ...f, ...patch }))
  }

  function startAdd() {
    setEditingId(null)
    setForm(BLANK_FORM)
    setShowForm(true)
  }

  function startEdit(f: FixtureType) {
    setEditingId(f.id)
    setForm(toForm(f))
    setShowForm(true)
  }

  function cancelForm() {
    setShowForm(false)
    setEditingId(null)
  }

  function handleImageFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      patchForm({ imageDataUrl: String(reader.result) })
    }
    reader.readAsDataURL(file)
  }

  function submitForm() {
    if (!form.series.trim() || !form.styleName.trim()) {
      showToast('error', '系列與款式名稱為必填')
      return
    }
    if (form.watt.trim() === '' || form.lumen.trim() === '' || form.minCeilingDepthCm.trim() === '') {
      showToast('error', '瓦數／流明／最小天花深度為必填')
      return
    }
    const payload: FixtureType = {
      id: editingId ?? crypto.randomUUID(),
      shape: form.shape,
      series: form.series.trim(),
      styleName: form.styleName.trim(),
      holeMm: form.holeMm.trim() === '' ? undefined : Number(form.holeMm),
      watt: Number(form.watt),
      lumen: Number(form.lumen),
      beamAngle: form.beamAngle.trim() === '' ? undefined : Number(form.beamAngle),
      beamType: form.beamType === '' ? undefined : form.beamType,
      colorControl: form.colorControl,
      minCeilingDepthCm: Number(form.minCeilingDepthCm),
      dotColor: form.dotColor,
      saleUnit: form.saleUnit,
      packLengthM: form.packLengthM.trim() === '' ? undefined : Number(form.packLengthM),
      unitPrice: form.unitPrice.trim() === '' ? undefined : Number(form.unitPrice),
      notCharged: form.notCharged,
      imageDataUrl: form.imageDataUrl.trim() === '' ? undefined : form.imageDataUrl,
    }
    if (editingId) {
      updateFixtureType(editingId, payload)
    } else {
      addFixtureType(payload)
    }
    setShowForm(false)
    setEditingId(null)
  }

  function handleDelete(f: FixtureType) {
    if (!confirm(`確定刪除「${f.series} ${f.styleName}」？引用此款的點位會變為未指定型號。`)) return
    removeFixtureType(f.id)
  }

  function handleExport() {
    const blob = new Blob([JSON.stringify(fixtureLibrary, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'fixtureLibrary.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result))
        if (!isFixtureTypeArray(parsed)) {
          showToast('error', '燈具庫檔案格式錯誤：需為 FixtureType 陣列')
          return
        }
        if (!confirm(`匯入將取代目前 ${fixtureLibrary.length} 款燈具庫，確定？`)) return
        replaceFixtureLibrary(parsed)
        showToast('info', '燈具庫匯入成功')
      } catch {
        showToast('error', '燈具庫檔案格式錯誤：非有效 JSON')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <span className="dialog-title">管理燈具庫</span>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            關閉
          </button>
        </div>

        <div className="library-manager__toolbar">
          <label className="btn btn-sm" style={{ margin: 0 }}>
            庫 JSON 匯入
            <input type="file" accept="application/json" hidden onChange={handleImportFile} />
          </label>
          <button type="button" className="btn btn-sm" onClick={handleExport}>
            庫 JSON 匯出
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={startAdd}>
            新增
          </button>
        </div>

        <div className="library-manager__list">
          {fixtureLibrary.length === 0 && <div className="fixture-palette__empty">尚無燈具，請新增</div>}
          {fixtureLibrary.map((f) => (
            <div key={f.id} className="library-manager__row">
              <span className="library-manager__row-dot" style={{ background: f.dotColor }} />
              <span className="library-manager__row-info">
                {f.series} {f.styleName}
                <small>
                  {f.shape} · {f.holeMm != null ? `${f.holeMm}mm/` : ''}
                  {f.watt}w · {f.saleUnit} · {f.unitPrice != null ? `$${f.unitPrice}` : '未定價'}
                </small>
              </span>
              <span className="library-manager__row-actions">
                <button type="button" className="btn btn-sm" onClick={() => startEdit(f)}>
                  編輯
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(f)}>
                  刪除
                </button>
              </span>
            </div>
          ))}
        </div>

        {showForm && (
          <div className="library-manager__form">
            <div className="library-manager__form-grid">
              <div className="field">
                <span className="field-label">形狀 shape</span>
                <select
                  className="select"
                  value={form.shape}
                  onChange={(e) => patchForm({ shape: e.target.value as FixtureType['shape'] })}
                >
                  <option value="point">點狀 point</option>
                  <option value="line">線狀 line</option>
                  <option value="square">方形 square</option>
                </select>
              </div>
              <div className="field">
                <span className="field-label">系列 series</span>
                <input className="input" value={form.series} onChange={(e) => patchForm({ series: e.target.value })} />
              </div>
              <div className="field">
                <span className="field-label">款式 styleName</span>
                <input
                  className="input"
                  value={form.styleName}
                  onChange={(e) => patchForm({ styleName: e.target.value })}
                />
              </div>
              <div className="field">
                <span className="field-label">嵌孔 holeMm</span>
                <input
                  className="input"
                  type="number"
                  value={form.holeMm}
                  onChange={(e) => patchForm({ holeMm: e.target.value })}
                />
              </div>
              <div className="field">
                <span className="field-label">瓦數 watt</span>
                <input className="input" type="number" value={form.watt} onChange={(e) => patchForm({ watt: e.target.value })} />
              </div>
              <div className="field">
                <span className="field-label">流明 lumen（參考值）</span>
                <input
                  className="input"
                  type="number"
                  value={form.lumen}
                  onChange={(e) => patchForm({ lumen: e.target.value })}
                />
              </div>
              <div className="field">
                <span className="field-label">光角 beamAngle</span>
                <input
                  className="input"
                  type="number"
                  value={form.beamAngle}
                  onChange={(e) => patchForm({ beamAngle: e.target.value })}
                />
              </div>
              <div className="field">
                <span className="field-label">光型 beamType</span>
                <select
                  className="select"
                  value={form.beamType}
                  onChange={(e) => patchForm({ beamType: e.target.value as FormState['beamType'] })}
                >
                  <option value="">（未設定）</option>
                  {BEAM_TYPES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <span className="field-label">控色 colorControl</span>
                <select
                  className="select"
                  value={form.colorControl}
                  onChange={(e) => patchForm({ colorControl: e.target.value as FixtureType['colorControl'] })}
                >
                  {COLOR_CONTROLS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <span className="field-label">最小天花深度 minCeilingDepthCm</span>
                <input
                  className="input"
                  type="number"
                  value={form.minCeilingDepthCm}
                  onChange={(e) => patchForm({ minCeilingDepthCm: e.target.value })}
                />
              </div>
              <div className="field">
                <span className="field-label">圖上圓點色 dotColor</span>
                <input
                  className="input"
                  type="color"
                  value={form.dotColor}
                  onChange={(e) => patchForm({ dotColor: e.target.value })}
                />
              </div>
              <div className="field">
                <span className="field-label">銷售單位 saleUnit</span>
                <select
                  className="select"
                  value={form.saleUnit}
                  onChange={(e) => patchForm({ saleUnit: e.target.value as FixtureType['saleUnit'] })}
                >
                  {SALE_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <span className="field-label">整包長度 packLengthM（線狀）</span>
                <input
                  className="input"
                  type="number"
                  value={form.packLengthM}
                  onChange={(e) => patchForm({ packLengthM: e.target.value })}
                />
              </div>
              <div className="field">
                <span className="field-label">單價 unitPrice（選填）</span>
                <input
                  className="input"
                  type="number"
                  value={form.unitPrice}
                  onChange={(e) => patchForm({ unitPrice: e.target.value })}
                />
              </div>
              <div className="field">
                <span className="field-label">參考圖片 imageDataUrl（選填）</span>
                <input className="input" type="file" accept="image/*" onChange={handleImageFile} />
              </div>
              <div className="field">
                <span className="field-label">&nbsp;</span>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={form.notCharged}
                    onChange={(e) => patchForm({ notCharged: e.target.checked })}
                  />
                  自購品項（notCharged，不計價）
                </label>
              </div>
            </div>

            <div className="library-manager__form-actions">
              <button type="button" className="btn btn-sm" onClick={cancelForm}>
                取消
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={submitForm}>
                {editingId ? '儲存修改' : '新增此款'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
