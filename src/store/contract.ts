// Store 對外契約 — Wave 0 由 Fable 鎖定。
// projectStore.ts 必須實作 ProjectStoreApi；uiStore.ts 必須實作 UiStoreApi。
// 消費端（canvas/panels/export）只准依賴本檔型別，不准依賴實作細節。
//
// undo 規則（設計書 §4.3#4）：zundo temporal 只包 project slice（partialize），
// 深度 50；viewport / 選取 / 工具狀態一律放 uiStore，不進 undo。
// 拖曳 commit 規則（§4.3#3）：拖曳中用臨時 state，pointerup 才呼叫 movePoints 等寫入 store。

import type {
  Project, ProjectMeta, FloorPlan, FixtureType, Zone,
  LightPoint, LineFixture, Circuit, TextAnnotation, ExtraItem, ExportSnapshot, XY,
} from '../domain/types'

// ---------- projectStore（zustand + zundo temporal） ----------

export interface ProjectStoreApi {
  project: Project

  // 專案層
  replaceProject(p: Project): void              // JSON 匯入 / 槽位還原（經 migrations）
  newProject(): void
  setMeta(patch: Partial<ProjectMeta>): void

  // 樓層（imageDataUrl 存 IndexedDB，store 內 plan.imageDataUrl 為已載入值）
  addPlan(plan: FloorPlan): void
  updatePlan(id: string, patch: Partial<FloorPlan>): void
  removePlan(id: string): void                  // 連帶刪該層 zones/points/lines/annotations

  // 燈具庫
  addFixtureType(f: FixtureType): void
  updateFixtureType(id: string, patch: Partial<FixtureType>): void
  removeFixtureType(id: string): void           // 引用中的點 fixtureTypeId 設 null
  replaceFixtureLibrary(list: FixtureType[]): void  // 庫 JSON 匯入

  // 區域
  addZone(z: Zone): void
  updateZone(id: string, patch: Partial<Zone>): void
  removeZone(id: string): void                  // 區內點 zoneId 設 null（未分區桶）

  // 點（放置時呼叫端先跑 domain/zoneAssign 算 zoneId 與 createdSeq）
  addPoint(p: LightPoint): void
  addPoints(ps: LightPoint[]): void             // AI 草稿批次
  updatePoint(id: string, patch: Partial<LightPoint>): void
  movePoints(moves: { id: string; x: number; y: number; zoneId: string | null }[]): void
    // 多選拖曳 pointerup 一次 commit = 一步 undo；zoneId 已由呼叫端重判（zoneIdLocked 者傳原值）
  removeElements(ids: string[]): void           // 點/線/區/標註通用刪除（§4.3#5）

  // 線燈
  addLine(l: LineFixture): void
  updateLine(id: string, patch: Partial<LineFixture>): void

  // 迴路
  addCircuit(c: Circuit): void
  updateCircuit(id: string, patch: Partial<Circuit>): void
  removeCircuit(id: string): void

  // 標註
  addAnnotation(a: TextAnnotation): void
  updateAnnotation(id: string, patch: Partial<TextAnnotation>): void

  // 報價附加列
  addExtraItem(e: ExtraItem): void
  updateExtraItem(id: string, patch: Partial<ExtraItem>): void
  removeExtraItem(id: string): void

  // 匯出快照
  pushSnapshot(s: ExportSnapshot): void

  nextCreatedSeq(): number                      // 全案遞增
}

// ---------- uiStore（不持久化、不進 undo） ----------

export type Tool = 'select' | 'place-point' | 'draw-line' | 'draw-zone' | 'calibrate' | 'annotate'

export interface Viewport { x: number; y: number; w: number; h: number }  // 世界座標視窗（viewBox）

export interface UiStoreApi {
  currentPlanId: string | null
  setCurrentPlan(id: string | null): void

  tool: Tool
  setTool(t: Tool): void

  selection: Set<string>                        // 點/線/區/標註 id 混放
  setSelection(ids: Set<string>): void
  toggleSelect(id: string): void
  clearSelection(): void

  viewports: Record<string, Viewport>           // planId → viewport（每層記住各自 viewport §4.3#17）
  setViewport(planId: string, vp: Viewport): void

  activeFixtureTypeId: string | null            // 左欄選中款 = 放置款（§4.3#8）
  setActiveFixtureType(id: string | null): void

  lastProjectFileDownloadAt: number | null      // 「上次下載專案檔：N 分鐘前」
  markProjectFileDownloaded(): void

  toast: { id: number; kind: 'info' | 'warn' | 'error'; text: string } | null
  showToast(kind: 'info' | 'warn' | 'error', text: string): void
}

// ---------- persistence（§3，agent B 實作於 persistence.ts） ----------
// - localStorage key 'lp:project:0/1/2' 三槽輪替，debounce 800ms，JSON 不含底圖
// - 底圖 idb-keyval key 'lp:img:{planId}'
// - 啟動 navigator.storage.persist()
// - QuotaExceededError → showToast('error', …) ＋ 立即觸發下載 .json 專案檔，禁止靜默失敗
// - projectFile.ts：downloadProjectFile(project)（內嵌底圖 dataURL）/ parseProjectFile(text)（走 migrations）

export type { Project, XY }
