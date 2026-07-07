// 一鍵匯出報表對話框 — 設計書 §5（清單）／§6.0（檢核）／§3.7（匯出時自動下載專案檔）／§6.4（快照＋變更摘要）。
import { useEffect, useState } from 'react'
import type { ExportSnapshot, Project } from '../domain/types'
import { buildQuantitySummary } from '../domain/summary'
import { validateForExport } from '../domain/validate'
import { buildDisplayNumbers } from '../domain/numbering'
import { lineLengthCm } from '../domain/lineLength'
import { computeChangeSummary, formatChangeSummaryText } from '../domain/diff'
import { changeSummaryFileName, pptxFileName, xlsxFileName } from '../export/filename'
import { downloadProjectFile } from '../store/projectFile'
import { useProjectStore } from '../store/projectStore'
import { useUiStore } from '../store/uiStore'
import { ChangeSummaryDialog } from './ChangeSummaryDialog'
import { formatDateYYYYMMDD } from '../shared/format'

interface Props {
  open: boolean
  onClose: () => void
}

/** 今天日期 'YYYY-MM-DD'，供交付日期預設值與匯出快照 dateISO 使用。 */
function todayISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // 延遲 revoke：立即撤銷可能讓瀏覽器來不及開始下載
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** ValidationIssue 沒有 id，用 code+索引 當 React key 與已確認勾選狀態的 key。 */
function issueKey(code: string, idx: number): string {
  return `${code}:${idx}`
}

export function ExportDialog({ open, onClose }: Props) {
  const project = useProjectStore((s) => s.project)
  const setMeta = useProjectStore((s) => s.setMeta)
  const pushSnapshot = useProjectStore((s) => s.pushSnapshot)
  const showToast = useUiStore((s) => s.showToast)

  const [versionN, setVersionN] = useState(project.meta.versionN)
  const [deliveryDate, setDeliveryDate] = useState(todayISO())
  const [confirmedWarnings, setConfirmedWarnings] = useState<Set<string>>(new Set())
  const [xlsxChecked, setXlsxChecked] = useState(true)
  const [pptxChecked, setPptxChecked] = useState(true)
  const [pngChecked, setPngChecked] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [progressText, setProgressText] = useState('')
  // 匯出完成後若有上一版快照 → 顯示變更摘要對話框（§6.4）
  const [changeText, setChangeText] = useState<string | null>(null)

  // 每次開啟對話框重置：版本欄預設 meta.versionN、交付日期預設今天、已確認勾選清空。
  useEffect(() => {
    if (open) {
      setVersionN(project.meta.versionN)
      setDeliveryDate(todayISO())
      setConfirmedWarnings(new Set())
      setXlsxChecked(true)
      setPptxChecked(true)
      setPngChecked(false)
      setExporting(false)
      setProgressText('')
      setChangeText(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  if (!open) return null

  // 匯出完成後只顯示變更摘要（下載 .txt 一併由該對話框提供）
  if (changeText !== null) {
    return (
      <ChangeSummaryDialog
        open
        text={changeText}
        fileName={changeSummaryFileName({ ...project.meta, versionN, deliveryDateISO: deliveryDate })}
        onClose={() => {
          setChangeText(null)
          onClose()
        }}
      />
    )
  }

  const summary = buildQuantitySummary(project)
  const issues = validateForExport(project)
  const errorIssues = issues.filter((i) => i.level === 'error')
  const warnIssues = issues.filter((i) => i.level === 'warn')
  const allWarnConfirmed = warnIssues.every((issue, idx) => confirmedWarnings.has(issueKey(issue.code, idx)))
  const anyTarget = xlsxChecked || pptxChecked || pngChecked
  const canExport = errorIssues.length === 0 && allWarnConfirmed && anyTarget && !exporting

  function toggleWarnConfirmed(key: string) {
    setConfirmedWarnings((s) => {
      const next = new Set(s)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  /** 連續下載之間的間隔：同一手勢連續多個下載，瀏覽器會默默擋掉後面的。 */
  const gap = () => new Promise((r) => setTimeout(r, 600))

  async function handleExport() {
    if (!canExport) return
    setExporting(true)
    try {
      // 本次匯出用的版本／日期以對話框當前值為準，寫回 store 的動作留到最後（見下方 setMeta）。
      const exportProject: Project = {
        ...project,
        meta: { ...project.meta, versionN, deliveryDateISO: deliveryDate },
      }
      const dateName = formatDateYYYYMMDD(deliveryDate)

      if (xlsxChecked) {
        setProgressText('產生報價單…')
        const { buildQuoteXlsxBlob } = await import('../export/excel/quoteBuilder')
        const blob = await buildQuoteXlsxBlob(exportProject, summary)
        downloadBlob(blob, xlsxFileName(exportProject.meta))
        await gap()
      }

      // PPTX 與分區 PNG 共用截圖素材（離屏 SVG 渲染，多樓層皆可）
      let zoneShots: Record<string, { dataUrl: string; w: number; h: number }> | null = null
      if (pptxChecked || pngChecked) {
        setProgressText('渲染分區截圖…')
        const { renderZoneCrops, renderPlanOverviewPng } = await import('../export/png/zoneCrops')
        zoneShots = await renderZoneCrops(exportProject)

        if (pptxChecked) {
          setProgressText('產生 PPT…')
          const overviews: Record<string, { dataUrl: string; w: number; h: number }> = {}
          for (const plan of exportProject.plans) {
            overviews[plan.id] = await renderPlanOverviewPng(exportProject, plan.id)
          }
          const { buildPptxBlob } = await import('../export/ppt/pptBuilder')
          const pptBlob = await buildPptxBlob(exportProject, summary, { overviews, zoneShots })
          downloadBlob(pptBlob, pptxFileName(exportProject.meta))
          await gap()
        }

        if (pngChecked && zoneShots) {
          setProgressText('下載分區 PNG…')
          for (const zone of exportProject.zones.filter((z) => !z.excluded)) {
            const shot = zoneShots[zone.id]
            if (!shot) continue
            const a = document.createElement('a')
            a.href = shot.dataUrl
            a.download = `${dateName}-${exportProject.meta.customerName}住宅案-${zone.code}${zone.name}.png`
            document.body.appendChild(a)
            a.click()
            document.body.removeChild(a)
            await gap()
          }
        }
      }

      // §3.7 鐵律：一鍵匯出報表自動同時下載專案檔。
      setProgressText('下載專案檔…')
      downloadProjectFile(exportProject)

      // §6.4：推快照＋與上一版比對產變更摘要
      const prevSnapshot = project.exportSnapshots[project.exportSnapshots.length - 1] ?? null
      const currSnapshot: ExportSnapshot = {
        versionN,
        dateISO: todayISO(),
        points: project.points.map((p) => ({ id: p.id, zoneId: p.zoneId, x: p.x, y: p.y, fixtureTypeId: p.fixtureTypeId })),
        // lengthCm = 該樓層已校準時的折線實長；未校準（lineLengthCm 回 null）以 0 代替。
        lines: project.lines.map((l) => {
          const linePlan = project.plans.find((p) => p.id === l.planId)
          const cm = linePlan ? lineLengthCm(l, linePlan) : null
          return { id: l.id, zoneId: l.zoneId, fixtureTypeId: l.fixtureTypeId, lengthCm: cm ?? 0 }
        }),
      }
      pushSnapshot(currSnapshot)

      setMeta({ versionN, deliveryDateISO: deliveryDate })
      setMeta({ versionN: versionN + 1 })

      if (prevSnapshot) {
        // numbersPrev 近似重建：沿用現存元素的 createdSeq（已刪元素以 0 代替，序號為近似值）。
        // ExportSnapshot 為規格鎖定型別、不含 createdSeq，此為最簡可行解，列入交付說明。
        const seqById = new Map<string, number>()
        for (const p of project.points) seqById.set(p.id, p.createdSeq)
        for (const l of project.lines) seqById.set(l.id, l.createdSeq)
        const prevPseudo: Project = {
          ...project,
          points: prevSnapshot.points.map((p) => ({
            id: p.id, planId: '', zoneId: p.zoneId, x: p.x, y: p.y,
            fixtureTypeId: p.fixtureTypeId, createdSeq: seqById.get(p.id) ?? 0,
          })),
          lines: prevSnapshot.lines.map((l) => ({
            id: l.id, planId: '', zoneId: l.zoneId, vertices: [],
            fixtureTypeId: l.fixtureTypeId, createdSeq: seqById.get(l.id) ?? 0,
          })),
        }
        const cs = computeChangeSummary(prevSnapshot, currSnapshot, {
          zoneCodeById: new Map(project.zones.map((z) => [z.id, z.code])),
          fixtureNameById: new Map(project.fixtureLibrary.map((f) => [f.id, `${f.series} ${f.styleName}`])),
          numbersPrev: buildDisplayNumbers(prevPseudo),
          numbersCurr: buildDisplayNumbers(project),
        })
        const text = formatChangeSummaryText(cs, { customerName: project.meta.customerName, dateISO: todayISO() })
        showToast('info', '匯出完成，請確認變更摘要')
        setExporting(false)
        setProgressText('')
        setChangeText(text)
        return
      }

      showToast('info', '匯出完成並已下載專案檔')
      onClose()
    } catch (err) {
      showToast('error', err instanceof Error ? `匯出失敗：${err.message}` : '匯出失敗')
    } finally {
      setExporting(false)
      setProgressText('')
    }
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" style={{ width: 760 }} onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <span className="dialog-title">一鍵匯出報表</span>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            關閉
          </button>
        </div>

        <div className="field-row">
          <div className="field">
            <span className="field-label">燈材方案版本 versionN</span>
            <input
              className="input"
              type="number"
              value={versionN}
              onChange={(e) => setVersionN(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <span className="field-label">交付日期</span>
            <input
              className="input"
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
            />
          </div>
        </div>

        <div className="property-panel__section">
          <div className="property-panel__section-title">匯出前檢核</div>
          {issues.length === 0 && (
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>無異常，可直接匯出。</div>
          )}

          {errorIssues.length > 0 && (
            <>
              <ul style={{ margin: '0 0 4px', paddingLeft: 18 }}>
                {errorIssues.map((issue, idx) => (
                  <li key={issueKey(issue.code, idx)} style={{ color: 'var(--danger)', fontSize: 12, marginBottom: 4 }}>
                    🔴 {issue.message}
                  </li>
                ))}
              </ul>
              <div style={{ fontSize: 12, color: 'var(--danger)', marginBottom: 8 }}>請先解決紅色項目</div>
            </>
          )}

          {warnIssues.map((issue, idx) => {
            const key = issueKey(issue.code, idx)
            return (
              <label key={key} className="checkbox-label" style={{ color: 'var(--warn)', marginBottom: 4 }}>
                <input type="checkbox" checked={confirmedWarnings.has(key)} onChange={() => toggleWarnConfirmed(key)} />
                🟡 {issue.message}（已確認）
              </label>
            )
          })}
        </div>

        <div className="property-panel__section">
          <div className="property-panel__section-title">匯出目標</div>
          <label className="checkbox-label" style={{ marginBottom: 4 }}>
            <input type="checkbox" checked={xlsxChecked} onChange={(e) => setXlsxChecked(e.target.checked)} />
            XLSX 報價單
          </label>
          <label className="checkbox-label" style={{ marginBottom: 4 }}>
            <input type="checkbox" checked={pptxChecked} onChange={(e) => setPptxChecked(e.target.checked)} />
            PPTX 燈材方案簡報
          </label>
          <label className="checkbox-label">
            <input type="checkbox" checked={pngChecked} onChange={(e) => setPngChecked(e.target.checked)} />
            分區 PNG（每區一張）
          </label>
        </div>

        <div className="property-panel__section">
          <div className="property-panel__section-title">數量預覽</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--text-dim)' }}>
                <th style={{ padding: '4px 6px' }}>品名</th>
                <th style={{ padding: '4px 6px', width: 80 }}>數量</th>
                <th style={{ padding: '4px 6px', width: 60 }}>單位</th>
                <th style={{ padding: '4px 6px', width: 90 }}>單價</th>
              </tr>
            </thead>
            <tbody>
              {summary.rows.map((row) => (
                <tr key={row.fixtureTypeId} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '4px 6px' }}>{row.displayName}</td>
                  <td style={{ padding: '4px 6px' }}>{Number.isNaN(row.totalQty) ? '未校準' : row.totalQty}</td>
                  <td style={{ padding: '4px 6px' }}>{row.saleUnit}</td>
                  <td style={{ padding: '4px 6px' }}>{row.unitPrice ?? '—'}</td>
                </tr>
              ))}
              {summary.rows.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: '8px 6px', color: 'var(--text-dim)' }}>
                    尚無點位/線燈可彙總
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="dialog-footer">
          <button type="button" className="btn" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn btn-primary" disabled={!canExport} onClick={handleExport}>
            {exporting ? progressText || '匯出中…' : '匯出'}
          </button>
        </div>
      </div>
    </div>
  )
}
