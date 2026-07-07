// 變更摘要 — 設計書 §6.4／§2.1「跨版本身分認 uuid」。
// 純函式，禁止 import React/zustand/匯出庫，只准 import 同目錄 domain 檔案。
import type { ExportSnapshot } from './types'
import { dist } from './geometry'

/** 位移超過此底圖 px 數才判定為「移動」（設計書 §6.4）。 */
const MOVE_THRESHOLD_PX = 30

export interface ChangeEntry {
  kind: 'added' | 'removed' | 'moved' | 'retyped'
  elementId: string
  description: string
}

export interface ChangeSummary {
  versionFrom: number
  versionTo: number
  entries: ChangeEntry[]
  qtyChanges: { fixtureName: string; from: number; to: number }[]
}

export interface ChangeSummaryContext {
  zoneCodeById: Map<string, string>
  fixtureNameById: Map<string, string>
  numbersPrev: Map<string, string>
  numbersCurr: Map<string, string>
}

type SnapshotPoint = ExportSnapshot['points'][number]
type SnapshotLine = ExportSnapshot['lines'][number]

/** 序號查詢：優先用對應版本的顯示序號 Map；查無時退回「{區碼}-?」（規格未涵蓋的防呆，見交付說明）。 */
function numberOf(
  id: string,
  zoneId: string | null,
  numbers: Map<string, string>,
  zoneCodeById: Map<string, string>,
): string {
  const num = numbers.get(id)
  if (num) return num
  const zoneCode = zoneId != null ? zoneCodeById.get(zoneId) : undefined
  return zoneCode ? `${zoneCode}-?` : '未-?'
}

/** 序號標籤：兩版序號不同時附註「（原 X）」，相同則只顯示現版序號。 */
function numberLabel(numCurr: string, numPrev: string): string {
  return numPrev !== numCurr ? `${numCurr}（原 ${numPrev}）` : numCurr
}

/** 序號標籤接上動作文字：標籤已含「（原 X）」時緊接不留空格，否則留一格分隔（比照設計書範例）。 */
function withAction(label: string, action: string): string {
  return label.endsWith('）') ? `${label}${action}` : `${label} ${action}`
}

/** 型號顯示名稱；查無或未指定型號時顯示「未指定型號」。 */
function fixtureNameOf(fixtureTypeId: string | null, fixtureNameById: Map<string, string>): string {
  if (fixtureTypeId == null) return '未指定型號'
  return fixtureNameById.get(fixtureTypeId) ?? '未指定型號'
}

/** 新增/刪除/換型判斷共用的元素形狀（點與線共通欄位）。 */
interface DiffElement {
  id: string
  zoneId: string | null
  fixtureTypeId: string | null
}

function makeAddedEntry(el: DiffElement, ctx: ChangeSummaryContext): ChangeEntry {
  const num = numberOf(el.id, el.zoneId, ctx.numbersCurr, ctx.zoneCodeById)
  const name = fixtureNameOf(el.fixtureTypeId, ctx.fixtureNameById)
  return { kind: 'added', elementId: el.id, description: `${num} 新增（${name}）` }
}

function makeRemovedEntry(el: DiffElement, ctx: ChangeSummaryContext): ChangeEntry {
  const num = numberOf(el.id, el.zoneId, ctx.numbersPrev, ctx.zoneCodeById)
  return { kind: 'removed', elementId: el.id, description: `${num} 刪除` }
}

function makeMovedEntry(prevEl: DiffElement, currEl: DiffElement, ctx: ChangeSummaryContext): ChangeEntry {
  const numCurr = numberOf(currEl.id, currEl.zoneId, ctx.numbersCurr, ctx.zoneCodeById)
  const numPrev = numberOf(prevEl.id, prevEl.zoneId, ctx.numbersPrev, ctx.zoneCodeById)
  return { kind: 'moved', elementId: currEl.id, description: withAction(numberLabel(numCurr, numPrev), '移動') }
}

function makeRetypedEntry(prevEl: DiffElement, currEl: DiffElement, ctx: ChangeSummaryContext): ChangeEntry {
  const numCurr = numberOf(currEl.id, currEl.zoneId, ctx.numbersCurr, ctx.zoneCodeById)
  const numPrev = numberOf(prevEl.id, prevEl.zoneId, ctx.numbersPrev, ctx.zoneCodeById)
  const fromName = fixtureNameOf(prevEl.fixtureTypeId, ctx.fixtureNameById)
  const toName = fixtureNameOf(currEl.fixtureTypeId, ctx.fixtureNameById)
  return {
    kind: 'retyped',
    elementId: currEl.id,
    description: withAction(numberLabel(numCurr, numPrev), `換型：${fromName} → ${toName}`),
  }
}

/** 按 fixtureTypeId 統計出現次數（含線），忽略未指定型號（null）。 */
function countByFixtureType(points: SnapshotPoint[], lines: SnapshotLine[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const p of points) {
    if (p.fixtureTypeId == null) continue
    counts.set(p.fixtureTypeId, (counts.get(p.fixtureTypeId) ?? 0) + 1)
  }
  for (const l of lines) {
    if (l.fixtureTypeId == null) continue
    counts.set(l.fixtureTypeId, (counts.get(l.fixtureTypeId) ?? 0) + 1)
  }
  return counts
}

/**
 * 以 uuid 比對 prev/curr 兩個 ExportSnapshot，產生變更摘要（設計書 §6.4）。
 * - 新增／刪除：id 存在與否
 * - 移動：僅點有座標，位移 > 30 底圖 px 判定；線快照無座標，不判斷移動
 * - 換型：fixtureTypeId 不同；可與移動同時成立（同一元素產生兩條 entry）
 * - 數量變化：按 fixtureTypeId 統計 prev/curr 數量差（含線），只列有變化者
 */
export function computeChangeSummary(
  prev: ExportSnapshot,
  curr: ExportSnapshot,
  ctx: ChangeSummaryContext,
): ChangeSummary {
  const entries: ChangeEntry[] = []

  const prevPointsById = new Map(prev.points.map((p) => [p.id, p]))
  const currPointsById = new Map(curr.points.map((p) => [p.id, p]))
  const prevLinesById = new Map(prev.lines.map((l) => [l.id, l]))
  const currLinesById = new Map(curr.lines.map((l) => [l.id, l]))

  // 新增（先點後線，各自依快照陣列順序）
  for (const p of curr.points) {
    if (!prevPointsById.has(p.id)) entries.push(makeAddedEntry(p, ctx))
  }
  for (const l of curr.lines) {
    if (!prevLinesById.has(l.id)) entries.push(makeAddedEntry(l, ctx))
  }

  // 刪除（先點後線）
  for (const p of prev.points) {
    if (!currPointsById.has(p.id)) entries.push(makeRemovedEntry(p, ctx))
  }
  for (const l of prev.lines) {
    if (!currLinesById.has(l.id)) entries.push(makeRemovedEntry(l, ctx))
  }

  // 移動 + 換型（點）：同一點依序檢查，先移動後換型
  for (const currP of curr.points) {
    const prevP = prevPointsById.get(currP.id)
    if (!prevP) continue
    if (dist(prevP, currP) > MOVE_THRESHOLD_PX) entries.push(makeMovedEntry(prevP, currP, ctx))
    if (prevP.fixtureTypeId !== currP.fixtureTypeId) entries.push(makeRetypedEntry(prevP, currP, ctx))
  }

  // 換型（線）：快照無座標，不判斷移動
  for (const currL of curr.lines) {
    const prevL = prevLinesById.get(currL.id)
    if (!prevL) continue
    if (prevL.fixtureTypeId !== currL.fixtureTypeId) entries.push(makeRetypedEntry(prevL, currL, ctx))
  }

  // 數量變化
  const prevCounts = countByFixtureType(prev.points, prev.lines)
  const currCounts = countByFixtureType(curr.points, curr.lines)
  const allTypeIds = new Set<string>([...prevCounts.keys(), ...currCounts.keys()])
  const qtyChanges: ChangeSummary['qtyChanges'] = []
  for (const typeId of allTypeIds) {
    const from = prevCounts.get(typeId) ?? 0
    const to = currCounts.get(typeId) ?? 0
    if (from !== to) {
      qtyChanges.push({ fixtureName: ctx.fixtureNameById.get(typeId) ?? '未指定型號', from, to })
    }
  }

  return { versionFrom: prev.versionN, versionTo: curr.versionN, entries, qtyChanges }
}

/** ISO 日期字串（'YYYY-MM-DD' 或完整 ISO）→ 'YYYY/MM/DD'。domain 不依賴 shared/，故自帶最小版本。 */
function formatDateSlash(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (m) return `${m[1]}/${m[2]}/${m[3]}`
  const d = new Date(iso)
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
}

/**
 * 產生「變更摘要.txt」內容（設計書 §6.4）。
 * 無任何變更時輸出單一提示句「本版與上一版點位無差異」。
 */
export function formatChangeSummaryText(cs: ChangeSummary, meta: { customerName: string; dateISO: string }): string {
  const title = `${meta.customerName} 燈材方案 第${cs.versionFrom}版 → 第${cs.versionTo}版 變更摘要（${formatDateSlash(meta.dateISO)}）`

  if (cs.entries.length === 0 && cs.qtyChanges.length === 0) {
    return `${title}\n本版與上一版點位無差異`
  }

  const lines: string[] = [title, ...cs.entries.map((e) => e.description), '', '數量變化：']
  if (cs.qtyChanges.length === 0) {
    lines.push('（無）')
  } else {
    for (const q of cs.qtyChanges) lines.push(`${q.fixtureName}：${q.from} → ${q.to}`)
  }
  return lines.join('\n')
}
