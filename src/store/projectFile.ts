// .json 專案檔 — 設計書 §3.7「.json 專案檔才是真正存檔」：內嵌底圖 dataURL，單檔可完整還原。
import type { Project } from '../domain/types'
import { migrate } from './migrations'
import { useUiStore } from './uiStore'

/** 今天日期 YYYYMMDD，供檔名使用。 */
function todayCompactISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}${m}${day}`
}

/**
 * 觸發瀏覽器下載完整專案檔（含底圖 dataURL），成功後標記「上次下載專案檔」時間。
 * 呼叫端：一鍵匯出報表自動下載、persistence.ts 存檔失敗時的緊急備份。
 */
export function downloadProjectFile(project: Project): void {
  const json = JSON.stringify(project, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const fileName = `${project.meta.customerName || '未命名'}-專案檔-${todayCompactISO()}.json`

  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  // 延遲 revoke：立即撤銷可能讓瀏覽器來不及開始下載（大 blob 尤甚）
  setTimeout(() => URL.revokeObjectURL(url), 10_000)

  useUiStore.getState().markProjectFileDownloaded()
}

/**
 * 解析使用者匯入的 .json 專案檔：JSON.parse → migrations 升級 → 基本欄位健檢。
 * 壞檔一律 throw 中文錯誤訊息，供呼叫端（AiImportDialog / TopBar 匯入按鈕）顯示。
 */
export function parseProjectFile(text: string): Project {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('專案檔案損壞：不是有效的 JSON 格式')
  }

  const project = migrate(raw)

  if (
    typeof project.schemaVersion !== 'number' ||
    !Array.isArray(project.plans) ||
    !Array.isArray(project.points)
  ) {
    throw new Error('專案檔案損壞：缺少必要欄位（schemaVersion / plans / points）')
  }

  return project
}
