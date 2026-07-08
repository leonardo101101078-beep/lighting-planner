// 頂欄 — 設計書 §5 第一列：專案名／樓層分頁／上傳底圖／專案 JSON 匯入匯出／
// 匯出全圖 PNG／上次下載專案檔提示／新建專案／匯入AI草稿（AiImportDialog，§7）。校準／一鍵匯出報表為後續階段佔位。
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useProjectStore } from '../store/projectStore'
import { useUiStore } from '../store/uiStore'
import { downloadProjectFile, parseProjectFile } from '../store/projectFile'
import { downsampleImage } from '../shared/image'
import { minutesAgo } from '../shared/format'
import { exportFullPlanPng, downloadDataUrl } from '../export/png/svgToPng'
import { PdfPagePicker } from './PdfPagePicker'
import type { PdfPagePickResult } from './PdfPagePicker'
import { MetaForm } from './MetaForm'
import { ExportDialog } from './ExportDialog'
import { ExtraItemsEditor } from './ExtraItemsEditor'
import { AiImportDialog } from './AiImportDialog'
import type { FloorPlan } from '../domain/types'

const LAST_DOWNLOAD_WARN_MINUTES = 30

/** 檔名去副檔名（'客廳2F.jpg' → '客廳2F'），供新樓層預設名稱使用。 */
function stripExt(fileName: string): string {
  const idx = fileName.lastIndexOf('.')
  return idx > 0 ? fileName.slice(0, idx) : fileName
}

interface PendingPlan {
  fileName: string
  dataUrl: string
  naturalW: number
  naturalH: number
}

export function TopBar() {
  const project = useProjectStore((s) => s.project)
  const replaceProject = useProjectStore((s) => s.replaceProject)
  const newProject = useProjectStore((s) => s.newProject)
  const addPlan = useProjectStore((s) => s.addPlan)
  const updatePlan = useProjectStore((s) => s.updatePlan)
  const removePlan = useProjectStore((s) => s.removePlan)

  const currentPlanId = useUiStore((s) => s.currentPlanId)
  const setCurrentPlan = useUiStore((s) => s.setCurrentPlan)
  const setTool = useUiStore((s) => s.setTool)
  const lastProjectFileDownloadAt = useUiStore((s) => s.lastProjectFileDownloadAt)
  const showToast = useUiStore((s) => s.showToast)

  const [metaOpen, setMetaOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [extraItemsOpen, setExtraItemsOpen] = useState(false)
  const [aiImportOpen, setAiImportOpen] = useState(false)
  const [hoveredPlanId, setHoveredPlanId] = useState<string | null>(null)
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pendingPlan, setPendingPlan] = useState<PendingPlan | null>(null)
  // 只用來每分鐘強制重render，讓「N 分鐘前」文案跟著時間跳動。
  const [, setTick] = useState(0)

  const uploadInputRef = useRef<HTMLInputElement>(null)
  const importInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 60_000)
    return () => clearInterval(timer)
  }, [])

  const currentPlan = project.plans.find((p) => p.id === currentPlanId) ?? null

  function handleUploadChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (file.type === 'application/pdf') {
      setPdfFile(file)
      return
    }

    downsampleImage(file)
      .then(({ dataUrl, naturalW, naturalH }) => {
        setPendingPlan({ fileName: file.name, dataUrl, naturalW, naturalH })
      })
      .catch(() => showToast('error', '圖片讀取失敗'))
  }

  function handlePdfPick(result: PdfPagePickResult) {
    setPendingPlan({
      fileName: pdfFile ? `${stripExt(pdfFile.name)}-${result.pageLabel}` : result.pageLabel,
      dataUrl: result.dataUrl,
      naturalW: result.naturalW,
      naturalH: result.naturalH,
    })
    setPdfFile(null)
  }

  function finalizeAddPlan(sourceGrade: 'cad' | 'photo') {
    if (!pendingPlan) return
    const id = crypto.randomUUID()
    addPlan({
      id,
      name: stripExt(pendingPlan.fileName),
      imageDataUrl: pendingPlan.dataUrl,
      imageNaturalW: pendingPlan.naturalW,
      imageNaturalH: pendingPlan.naturalH,
      fileName: pendingPlan.fileName,
      sourceGrade,
    })
    setCurrentPlan(id)
    setPendingPlan(null)
  }

  function handleRenamePlan(plan: FloorPlan) {
    const next = window.prompt('樓層名稱', plan.name)
    if (next != null && next.trim() !== '') {
      updatePlan(plan.id, { name: next.trim() })
    }
  }

  function handleDeletePlan(plan: FloorPlan) {
    if (!window.confirm(`確定刪除樓層「${plan.name}」？此樓層的區域／點位／線燈／標註會一併刪除。`)) return
    removePlan(plan.id)
    if (currentPlanId === plan.id) {
      const remaining = project.plans.filter((p) => p.id !== plan.id)
      setCurrentPlan(remaining[0]?.id ?? null)
    }
  }

  function handleExportJson() {
    downloadProjectFile(project)
  }

  function handleImportChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    file
      .text()
      .then((text) => {
        try {
          const parsed = parseProjectFile(text)
          replaceProject(parsed)
          setCurrentPlan(parsed.plans[0]?.id ?? null)
          showToast('info', '專案匯入成功')
        } catch (err) {
          showToast('error', err instanceof Error ? err.message : '專案檔案損壞')
        }
      })
      .catch(() => showToast('error', '專案檔案讀取失敗'))
  }

  function handleExportPng() {
    if (!currentPlan) {
      showToast('error', '請先選擇樓層')
      return
    }
    // CanvasStage 尚未建立；約定其渲染的 <svg> 掛在 .canvas-stage 容器內（見 theme.css 既有 grid-area）。
    const svgEl = document.querySelector<SVGSVGElement>('.canvas-stage svg')
    if (!svgEl) {
      showToast('error', '找不到畫布，無法匯出 PNG')
      return
    }
    exportFullPlanPng(svgEl, currentPlan)
      .then((pngDataUrl) => {
        const fileName = `${project.meta.customerName || '未命名'}-${currentPlan.name}-點位圖.png`
        downloadDataUrl(pngDataUrl, fileName)
      })
      .catch(() => showToast('error', 'PNG 匯出失敗'))
  }

  function handleNewProject() {
    if (!window.confirm('確定新建專案？目前未儲存的變更將會遺失。')) return
    newProject()
    setCurrentPlan(null)
  }

  const lastDownloadText =
    lastProjectFileDownloadAt == null ? '尚未下載專案檔' : `上次下載專案檔：${minutesAgo(lastProjectFileDownloadAt)}`
  const lastDownloadWarn =
    lastProjectFileDownloadAt != null &&
    Date.now() - lastProjectFileDownloadAt > LAST_DOWNLOAD_WARN_MINUTES * 60_000

  return (
    <div
      className="topbar panel"
      style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 12px', overflowX: 'auto' }}
    >
      <button type="button" className="btn" onClick={() => setMetaOpen(true)}>
        {project.meta.customerName || '未命名專案'}
      </button>

      <div style={{ display: 'flex', gap: 4 }}>
        {project.plans.map((plan) => (
          <div
            key={plan.id}
            onMouseEnter={() => setHoveredPlanId(plan.id)}
            onMouseLeave={() => setHoveredPlanId((h) => (h === plan.id ? null : h))}
            style={{ display: 'flex', alignItems: 'center', gap: 2 }}
          >
            <button
              type="button"
              className={'btn btn-sm' + (plan.id === currentPlanId ? ' btn-primary' : '')}
              onClick={() => setCurrentPlan(plan.id)}
            >
              {plan.name}
            </button>
            {hoveredPlanId === plan.id && (
              <>
                <button type="button" className="btn btn-sm" title="改名" onClick={() => handleRenamePlan(plan)}>
                  ✎
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  title="刪除樓層"
                  onClick={() => handleDeletePlan(plan)}
                >
                  ×
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      <button type="button" className="btn btn-sm" onClick={() => uploadInputRef.current?.click()}>
        ＋上傳底圖
      </button>
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*,application/pdf"
        hidden
        onChange={handleUploadChange}
      />

      <button type="button" className="btn btn-sm" disabled={!currentPlan} onClick={() => setTool('calibrate')}>
        校準
      </button>
      <button type="button" className="btn btn-sm" onClick={() => setAiImportOpen(true)}>
        匯入AI草稿
      </button>

      <button type="button" className="btn btn-sm" onClick={handleExportJson}>
        專案 JSON 匯出
      </button>
      <button type="button" className="btn btn-sm" onClick={() => importInputRef.current?.click()}>
        專案 JSON 匯入
      </button>
      <input
        ref={importInputRef}
        type="file"
        accept="application/json"
        hidden
        onChange={handleImportChange}
      />

      <button type="button" className="btn btn-sm" onClick={handleExportPng}>
        匯出全圖 PNG
      </button>

      <button type="button" className="btn btn-sm" onClick={() => setExtraItemsOpen(true)}>
        報價附加項
      </button>

      <button type="button" className="btn btn-sm btn-primary" onClick={() => setExportOpen(true)}>
        一鍵匯出報表
      </button>

      <button type="button" className="btn btn-sm btn-danger" onClick={handleNewProject}>
        新建專案
      </button>

      <button
        type="button"
        className="btn btn-sm"
        onClick={() => window.open(`${import.meta.env.BASE_URL}使用手冊.html`, '_blank', 'noopener')}
      >
        使用說明
      </button>

      <span
        className={'badge' + (lastDownloadWarn ? ' badge-warn' : '')}
        style={{ marginLeft: 'auto', flexShrink: 0 }}
      >
        {lastDownloadText}
      </span>

      <MetaForm open={metaOpen} onClose={() => setMetaOpen(false)} />
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />
      <ExtraItemsEditor open={extraItemsOpen} onClose={() => setExtraItemsOpen(false)} />
      <AiImportDialog open={aiImportOpen} onClose={() => setAiImportOpen(false)} />

      {pdfFile && <PdfPagePicker file={pdfFile} onPick={handlePdfPick} onClose={() => setPdfFile(null)} />}

      {pendingPlan && (
        <div className="dialog-backdrop" onClick={() => setPendingPlan(null)}>
          <div className="dialog" style={{ width: 360 }} onClick={(e) => e.stopPropagation()}>
            <div className="dialog-header">
              <span className="dialog-title">圖面來源</span>
            </div>
            <p style={{ marginBottom: 12, fontSize: 12, color: 'var(--text-dim)' }}>
              「{pendingPlan.fileName}」是 CAD 圖還是手機翻拍照？翻拍照的坪數／實長會自動標示 [估]。
            </p>
            <div className="dialog-footer">
              <button type="button" className="btn" onClick={() => finalizeAddPlan('cad')}>
                CAD 圖
              </button>
              <button type="button" className="btn btn-primary" onClick={() => finalizeAddPlan('photo')}>
                手機翻拍
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
