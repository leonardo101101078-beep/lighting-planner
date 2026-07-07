// 檔名唯一實作 — 設計書 §6.2/§6.3，格式照《AI工作流規則-PPT與報價.md》第 2 節。
import type { ProjectMeta } from '../domain/types'
import { formatDateYYYYMMDD } from '../shared/format'

/** `{YYYYMMDD}-{customerName}住宅案.xlsx`（日期用 meta.deliveryDateISO）。 */
export function xlsxFileName(meta: ProjectMeta): string {
  return `${formatDateYYYYMMDD(meta.deliveryDateISO)}-${meta.customerName}住宅案.xlsx`
}

/** `{YYYYMMDD}-{customerName}住宅案-燈材方案{versionN}版.pptx`。 */
export function pptxFileName(meta: ProjectMeta): string {
  return `${formatDateYYYYMMDD(meta.deliveryDateISO)}-${meta.customerName}住宅案-燈材方案${meta.versionN}版.pptx`
}

/** `{YYYYMMDD}-{customerName}住宅案-變更摘要.txt`。 */
export function changeSummaryFileName(meta: ProjectMeta): string {
  return `${formatDateYYYYMMDD(meta.deliveryDateISO)}-${meta.customerName}住宅案-變更摘要.txt`
}
