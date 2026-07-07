// 共用格式化工具 — 日期、單位換算、補零。純函式，不依賴 React/store。

/** 補零到兩位，如 pad2(7) === '07'。 */
export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** ISO 日期字串（'YYYY-MM-DD' 或完整 ISO）→ 'YYYYMMDD'，供檔名使用。 */
export function formatDateYYYYMMDD(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (m) return `${m[1]}${m[2]}${m[3]}`
  const d = new Date(iso)
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`
}

/** ISO 日期字串 → 'YYYY/MM/DD'，供封面顯示使用。 */
export function formatDateSlash(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (m) return `${m[1]}/${m[2]}/${m[3]}`
  const d = new Date(iso)
  return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`
}

/** cm → m。 */
export function cmToM(cm: number): number {
  return cm / 100
}

/** cm² → 坪（1 坪 = 33058 cm²，設計書 §2.1）。 */
export function pingFromCm2(cm2: number): number {
  return cm2 / 33058
}

/** 時間戳 → 「N 分鐘前」文案，供 TopBar「上次下載專案檔」顯示使用。 */
export function minutesAgo(ts: number): string {
  const minutes = Math.max(0, Math.floor((Date.now() - ts) / 60000))
  return `${minutes} 分鐘前`
}
