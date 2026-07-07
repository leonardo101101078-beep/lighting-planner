// 持久化 — 設計書 §3 全套。資料遺失是本工具最大風險，所有寫入路徑一律 try/catch，禁止靜默失敗。
//
// 兩層儲存：
// 1. localStorage 三槽輪替 'lp:project:0/1/2'：{ savedAt, project }，project.plans[].imageDataUrl 清空存字串長度為 0
// 2. IndexedDB（idb-keyval）key 'lp:img:{planId}'：各樓層底圖 dataURL
//
// 【規格未定義、自行決定】
// - 底圖是否已變更以「與上次寫入 idb 的字串是否相同」比對，避免每次 debounce 都重寫整包 base64。
// - 三槽輪替索引：啟動時讀到最新有效槽位後，下一次寫入從「該槽位的下一格」開始，
//   確保剛讀到的好槽位不會被下一次自動存檔立刻蓋掉。
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval'
import type { Project } from '../domain/types'
import { useProjectStore } from './projectStore'
import { useUiStore } from './uiStore'
import { migrate } from './migrations'
import { downloadProjectFile } from './projectFile'

const SLOT_KEYS = ['lp:project:0', 'lp:project:1', 'lp:project:2'] as const
const SAVE_DEBOUNCE_MS = 800

let nextSlotIndex = 0
let saveTimer: ReturnType<typeof setTimeout> | null = null
/** planId → 上次已寫入 idb-keyval 的 imageDataUrl，用來判斷底圖是否變更。 */
let lastWrittenImages = new Map<string, string>()

function imageKey(planId: string): string {
  return `lp:img:${planId}`
}

/** 存檔用：把底圖 dataURL 清空，避免結構化 JSON 塞進整包 base64 圖片。 */
function projectWithoutImages(project: Project): Project {
  return { ...project, plans: project.plans.map((p) => ({ ...p, imageDataUrl: '' })) }
}

/** 任何寫入失敗（含 QuotaExceededError）：大聲彈錯 ＋ 立即觸發 .json 備份下載，禁止靜默失敗。 */
function handleWriteFailure(context: string, err: unknown, project: Project): void {
  console.error(`[persistence] ${context}`, err)
  useUiStore
    .getState()
    .showToast('error', `${context}，已自動下載專案備份檔，請確認檔案已妥善保存。`)
  downloadProjectFile(project)
}

/** 讀取單一槽位並基本驗證，壞檔（JSON 壞掉 / 缺 savedAt）回傳 null。 */
function readSlot(index: number): { savedAt: number; project: unknown } | null {
  const text = localStorage.getItem(SLOT_KEYS[index])
  if (!text) return null
  try {
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed.savedAt === 'number' && parsed.project) {
      return { savedAt: parsed.savedAt, project: parsed.project }
    }
    return null
  } catch {
    return null
  }
}

/** 從 idb-keyval 補回各樓層底圖 dataURL。 */
async function hydrateImages(project: Project): Promise<Project> {
  const plans = await Promise.all(
    project.plans.map(async (p) => {
      try {
        const img = await idbGet<string>(imageKey(p.id))
        return { ...p, imageDataUrl: img ?? '' }
      } catch {
        return { ...p, imageDataUrl: '' }
      }
    }),
  )
  return { ...project, plans }
}

/** 依 savedAt 由新到舊嘗試各槽位，第一個能通過 migrate 的視為有效存檔。 */
async function loadLatestProject(): Promise<Project | null> {
  const candidates = SLOT_KEYS.map((_, index) => ({ index, slot: readSlot(index) }))
    .filter((c): c is { index: number; slot: { savedAt: number; project: unknown } } => c.slot !== null)
    .sort((a, b) => b.slot.savedAt - a.slot.savedAt)

  for (const c of candidates) {
    try {
      const migrated = migrate(c.slot.project)
      const withImages = await hydrateImages(migrated)
      nextSlotIndex = (c.index + 1) % SLOT_KEYS.length
      lastWrittenImages = new Map(withImages.plans.map((p) => [p.id, p.imageDataUrl]))
      return withImages
    } catch (err) {
      console.error('[persistence] 槽位存檔升級失敗，改嘗試下一新的槽位', err)
    }
  }
  return null
}

/** 把目前各樓層底圖同步進 idb-keyval：新增/變更寫入，樓層被刪除則刪對應 key。 */
async function syncPlanImages(project: Project): Promise<void> {
  const currentPlanIds = new Set(project.plans.map((p) => p.id))

  for (const planId of [...lastWrittenImages.keys()]) {
    if (!currentPlanIds.has(planId)) {
      await idbDel(imageKey(planId))
      lastWrittenImages.delete(planId)
    }
  }

  for (const plan of project.plans) {
    const prev = lastWrittenImages.get(plan.id)
    if (plan.imageDataUrl && plan.imageDataUrl !== prev) {
      await idbSet(imageKey(plan.id), plan.imageDataUrl)
      lastWrittenImages.set(plan.id, plan.imageDataUrl)
    }
  }
}

/** 寫入下一個輪替槽位（結構化 JSON，不含底圖）。 */
function saveJsonSlot(project: Project): void {
  const key = SLOT_KEYS[nextSlotIndex]
  const payload = { savedAt: Date.now(), project: projectWithoutImages(project) }
  localStorage.setItem(key, JSON.stringify(payload))
  nextSlotIndex = (nextSlotIndex + 1) % SLOT_KEYS.length
}

async function persistNow(project: Project): Promise<void> {
  try {
    await syncPlanImages(project)
  } catch (err) {
    handleWriteFailure('底圖存檔失敗', err, project)
    return
  }
  try {
    saveJsonSlot(project)
  } catch (err) {
    handleWriteFailure('專案存檔失敗', err, project)
  }
}

/** 訂閱 projectStore：project 變更 debounce 800ms 後自動存檔。 */
function subscribeAutoSave(): void {
  useProjectStore.subscribe((state) => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      void persistNow(state.project)
    }, SAVE_DEBOUNCE_MS)
  })
}

/**
 * App 啟動時呼叫一次：
 * 1. 申請持久化儲存權限（失敗不影響流程）
 * 2. 載入最新有效槽位（含底圖回填），無存檔則 newProject()
 * 3. 掛上自動存檔訂閱
 */
export async function initPersistence(): Promise<void> {
  try {
    if (navigator.storage?.persist) {
      await navigator.storage.persist()
    }
  } catch (err) {
    console.error('[persistence] navigator.storage.persist() 失敗（不影響後續流程）', err)
  }

  const restored = await loadLatestProject()
  if (restored) {
    useProjectStore.getState().replaceProject(restored)
  } else {
    useProjectStore.getState().newProject()
  }

  subscribeAutoSave()
}
