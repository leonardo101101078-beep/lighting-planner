// 每坪需求流明參考值 — 逐字照抄《燈光點位規劃工具-MVP設計.md》§8.2。
// 規則文件中不存在正式數據，一律業界參考值，逐筆加註 TODO；UI 需顯示「參考值」。
// 達成率 = 區內Σ流明 ÷ (坪數 × 標準值)。

/** 單一房型的每坪流明標準；lmPerPing 全為 TODO 參考值。 */
export interface LumenStandard {
  /** §8.2 房型顯示名稱，作為 standardForZoneName 比對命中時的 matched 回傳值。 */
  name: string
  lmPerPing: number
  /** 區名關鍵字比對表：區名含任一關鍵字即視為命中此房型。 */
  keywords: string[]
}

// 【規格未定義、自行決定】關鍵字表涵蓋 §8.2 八類原文詞＋常見同義詞，供區名模糊比對。
// 回報用關鍵字表（依此表逐一列出）：
//   玄關/走廊 → 玄關、走廊、門廊
//   客廳     → 客廳、起居室
//   餐廳     → 餐廳、用餐區
//   廚房     → 廚房、中島
//   書房     → 書房、工作室、辦公室
//   臥室     → 臥、客房（'臥'已涵蓋臥室/主臥/次臥/主人房等含「臥」字之詞）
//   衛浴     → 衛浴、浴室、廁所、衛生間、浴廁
//   衣帽間   → 衣帽、更衣
export const lumenStandards: LumenStandard[] = [
  { name: '玄關/走廊', lmPerPing: 250, keywords: ['玄關', '走廊', '門廊'] }, // TODO: 待萊廷提供實際值
  { name: '客廳', lmPerPing: 400, keywords: ['客廳', '起居室'] }, // TODO: 待萊廷提供實際值
  { name: '餐廳', lmPerPing: 400, keywords: ['餐廳', '用餐區'] }, // TODO: 待萊廷提供實際值
  { name: '廚房', lmPerPing: 600, keywords: ['廚房', '中島'] }, // TODO: 待萊廷提供實際值
  { name: '書房', lmPerPing: 600, keywords: ['書房', '工作室', '辦公室'] }, // TODO: 待萊廷提供實際值
  { name: '臥室', lmPerPing: 300, keywords: ['臥', '客房'] }, // TODO: 待萊廷提供實際值
  { name: '衛浴', lmPerPing: 400, keywords: ['衛浴', '浴室', '廁所', '衛生間', '浴廁'] }, // TODO: 待萊廷提供實際值
  { name: '衣帽間', lmPerPing: 350, keywords: ['衣帽', '更衣'] }, // TODO: 待萊廷提供實際值
]

export interface MatchedStandard {
  lmPerPing: number
  matched: string
}

/**
 * 依區名關鍵字比對房型每坪流明標準。
 * 複合區（如「玄關+客廳」）同時命中多類 → 取較高標準（保守估計較嚴格需求）。
 * 比不到任何關鍵字 → null（UI 顯示「未對應房型」，不列入達成率計算）。
 */
export function standardForZoneName(name: string): MatchedStandard | null {
  let best: MatchedStandard | null = null
  for (const standard of lumenStandards) {
    const hit = standard.keywords.some((kw) => name.includes(kw))
    if (!hit) continue
    if (best == null || standard.lmPerPing > best.lmPerPing) {
      best = { lmPerPing: standard.lmPerPing, matched: standard.name }
    }
  }
  return best
}
