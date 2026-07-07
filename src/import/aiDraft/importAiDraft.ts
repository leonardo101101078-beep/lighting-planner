// AI 草稿匯入 — 純函式，不寫 store（呼叫端負責 addPoints）。見設計書 §7。
// 座標語意鎖死：xPct/yPct 相對「當前底圖完整尺寸」百分比 → x = xPct/100 × plan.imageNaturalW（y 同理）。
// zoneCode 對不上現有區 → zoneId: null 進未分區桶並列入報告，不自動建區。
// suggestedFixture 對燈具庫寬鬆比對，比不到 → fixtureTypeId: null 列入報告。
import { parseAiDraft } from './schema'
import type { FixtureType, LightPoint, Project } from '../../domain/types'

export interface AiImportReport {
  total: number
  matchedZone: number
  unmatchedZone: string[]
  matchedFixture: number
  unmatchedFixture: string[]
}

export interface AiImportResult {
  points: LightPoint[]
  report: AiImportReport
}

/** 去掉字串結尾的常見裝飾性後綴（'系列'/'款'），讓比對抓到核心關鍵字（如 '輕智能系列'→'輕智能'）。 */
function stripSuffix(s: string, suffixes: string[]): string {
  for (const suf of suffixes) {
    if (s.endsWith(suf) && s.length > suf.length) return s.slice(0, -suf.length)
  }
  return s
}

/**
 * 燈具寬鬆比對：去空白＋轉小寫後，比對 series/styleName（去裝飾後綴）與 holeMm/watt 片段
 * 是否被 suggestedFixture 字串包含。四項中命中 ≥2 項才判定比對成功（避免只憑瓦數誤配同瓦數不同孔徑
 * 的款式）；取命中數最高者，同分取燈具庫中較前者。全部 <2 項回傳 null（列入報告未對應）。
 * 【規格未定義、自行決定】"寬鬆比對"未定義精確門檻，選最簡單可用的計分規則。
 */
export function matchFixture(suggested: string, library: FixtureType[]): string | null {
  const norm = suggested.replace(/\s+/g, '').toLowerCase()
  let bestId: string | null = null
  let bestScore = 0
  for (const f of library) {
    const seriesKey = stripSuffix(f.series, ['系列']).toLowerCase()
    const styleKey = stripSuffix(f.styleName, ['款']).toLowerCase()
    let score = 0
    if (seriesKey && norm.includes(seriesKey)) score++
    if (styleKey && norm.includes(styleKey)) score++
    if (f.holeMm != null && norm.includes(`${f.holeMm}mm`)) score++
    if (norm.includes(`${f.watt}w`)) score++
    if (score > bestScore) {
      bestScore = score
      bestId = f.id
    }
  }
  return bestScore >= 2 ? bestId : null
}

/** 沿用 projectStore.nextCreatedSeq 的算法（全案遞增）；純函式不可呼叫 store，故就地重算。 */
function nextSeqFrom(project: Project): number {
  let max = 0
  for (const p of project.points) if (p.createdSeq > max) max = p.createdSeq
  for (const l of project.lines) if (l.createdSeq > max) max = l.createdSeq
  return max + 1
}

export function importAiDraft(json: unknown, project: Project, targetPlanId: string): AiImportResult {
  const draft = parseAiDraft(json)

  const plan = project.plans.find((p) => p.id === targetPlanId)
  if (!plan) {
    throw new Error('找不到目標樓層，請先選擇有效的樓層再匯入')
  }

  const zonesOfPlan = project.zones.filter((z) => z.planId === targetPlanId)
  const zoneByCode = new Map(zonesOfPlan.map((z) => [z.code, z]))

  const unmatchedZoneSet = new Set<string>()
  const unmatchedFixtureSet = new Set<string>()
  let matchedZone = 0
  let matchedFixture = 0

  let seq = nextSeqFrom(project)
  const points: LightPoint[] = draft.points.map((dp) => {
    const zone = zoneByCode.get(dp.zoneCode)
    const zoneId = zone ? zone.id : null
    if (zone) matchedZone++
    else unmatchedZoneSet.add(dp.zoneCode)

    let fixtureTypeId: string | null = null
    if (dp.suggestedFixture) {
      fixtureTypeId = matchFixture(dp.suggestedFixture, project.fixtureLibrary)
      if (fixtureTypeId) matchedFixture++
      else unmatchedFixtureSet.add(dp.suggestedFixture)
    }

    const point: LightPoint = {
      id: crypto.randomUUID(),
      planId: targetPlanId,
      zoneId,
      x: (dp.xPct / 100) * plan.imageNaturalW,
      y: (dp.yPct / 100) * plan.imageNaturalH,
      fixtureTypeId,
      draft: { confidence: dp.confidence, reason: dp.reason, desc: dp.desc },
      createdSeq: seq,
    }
    seq += 1
    return point
  })

  return {
    points,
    report: {
      total: points.length,
      matchedZone,
      unmatchedZone: Array.from(unmatchedZoneSet),
      matchedFixture,
      unmatchedFixture: Array.from(unmatchedFixtureSet),
    },
  }
}
