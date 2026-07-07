// UI 狀態 store — 純 zustand，不 persist、不進 undo（見 contract.ts 註解）。
// viewport / 選取 / 工具狀態一律放這裡，projectStore 的 temporal 只包 project slice。
import { create } from 'zustand'
import type { UiStoreApi } from './contract'

let toastSeq = 0

export const useUiStore = create<UiStoreApi>()((set) => ({
  currentPlanId: null,
  setCurrentPlan: (id) => set({ currentPlanId: id }),

  tool: 'select',
  setTool: (t) => set({ tool: t }),

  selection: new Set<string>(),
  setSelection: (ids) => set({ selection: ids }),
  toggleSelect: (id) =>
    set((s) => {
      const next = new Set(s.selection)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return { selection: next }
    }),
  clearSelection: () => set({ selection: new Set() }),

  viewports: {},
  setViewport: (planId, vp) =>
    set((s) => ({ viewports: { ...s.viewports, [planId]: vp } })),

  activeFixtureTypeId: null,
  setActiveFixtureType: (id) => set({ activeFixtureTypeId: id }),

  lastProjectFileDownloadAt: null,
  markProjectFileDownloaded: () => set({ lastProjectFileDownloadAt: Date.now() }),

  toast: null,
  showToast: (kind, text) => set({ toast: { id: ++toastSeq, kind, text } }),
}))
