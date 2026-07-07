// AI 草稿匯入 — zod schema，逐欄照《燈光點位規劃工具-MVP設計.md》§7 JSON 範例鎖死。
// confidence 只收 '高'|'中'|'低'（不是 0–1 數字，規格鎖死）；xPct/yPct 為「當前底圖完整尺寸」百分比（0–100）。
// parse 失敗一律 throw 中文訊息，供 AiImportDialog 直接 showToast 顯示。
import { z } from 'zod'

export const aiDraftZoneSchema = z.object({
  code: z.string(),
  name: z.string(),
})

export const aiDraftPointSchema = z.object({
  zoneCode: z.string(),
  desc: z.string().optional(),
  xPct: z.number().min(0).max(100),
  yPct: z.number().min(0).max(100),
  suggestedFixture: z.string().optional(),
  confidence: z.enum(['高', '中', '低']),
  reason: z.string().optional(),
})

export const aiDraftSchema = z.object({
  planName: z.string(),
  zones: z.array(aiDraftZoneSchema),
  points: z.array(aiDraftPointSchema),
})

export type AiDraftZone = z.infer<typeof aiDraftZoneSchema>
export type AiDraftPoint = z.infer<typeof aiDraftPointSchema>
export type AiDraft = z.infer<typeof aiDraftSchema>

/** 常見 zod issue code → 中文說明；沒對應到的 code 退回 issue.message（英文，仍可讀）。 */
function zhIssueReason(issue: { code: string; message: string }): string {
  switch (issue.code) {
    case 'invalid_type':
      return '型別錯誤或缺少必要欄位'
    case 'invalid_value':
    case 'invalid_enum_value':
      return '值不在允許範圍內（confidence 只收 高/中/低）'
    case 'too_big':
      return '數值超出上限（xPct/yPct 須為 0–100）'
    case 'too_small':
      return '數值低於下限（xPct/yPct 須為 0–100）'
    default:
      return issue.message
  }
}

/**
 * 驗證 AI 草稿 JSON，失敗時 throw 中文訊息（列出每個欄位的問題），
 * 供 AiImportDialog 直接 catch 後 showToast 顯示，不需再轉譯 zod 原生錯誤。
 */
export function parseAiDraft(json: unknown): AiDraft {
  const result = aiDraftSchema.safeParse(json)
  if (!result.success) {
    const lines = result.error.issues.map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join('.') : '(根層級)'
      return `${path}：${zhIssueReason(issue)}`
    })
    throw new Error(`AI 草稿 JSON 格式錯誤：\n${lines.join('\n')}`)
  }
  return result.data
}
