// 專案資料 store — zustand + zundo(temporal)。
// partialize 只包 { project }，排除任何 UI 狀態；undo 深度 50（設計書 §4.3#4）。
import { create } from 'zustand'
import { temporal } from 'zundo'
import type { ProjectStoreApi } from './contract'
import type { Project } from '../domain/types'
import { COMPANY_NAME, CURRENT_SCHEMA_VERSION } from '../domain/types'
import { seedFixtures } from '../data/seedFixtures'

/** 今天日期 YYYY-MM-DD，供 meta.deliveryDateISO 預設值使用。 */
function todayISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 建立一份全新空白專案（newProject / 啟動時無存檔皆用此）。 */
function createEmptyProject(): Project {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: crypto.randomUUID(),
    meta: {
      customerName: '',
      handler: '',
      companyName: COMPANY_NAME,
      versionN: 1,
      deliveryDateISO: todayISO(),
      basicRequirements: [],
      proposalPoints: [],
    },
    plans: [],
    fixtureLibrary: seedFixtures.map((f) => ({ ...f })), // 複本，避免共用同一物件參照
    zones: [],
    points: [],
    lines: [],
    circuits: [],
    annotations: [],
    extraItems: [],
    exportSnapshots: [],
  }
}

export const useProjectStore = create<ProjectStoreApi>()(
  temporal(
    (set, get) => ({
      project: createEmptyProject(),

      replaceProject: (p) => set({ project: p }),
      newProject: () => set({ project: createEmptyProject() }),
      setMeta: (patch) =>
        set((s) => ({ project: { ...s.project, meta: { ...s.project.meta, ...patch } } })),

      addPlan: (plan) =>
        set((s) => ({ project: { ...s.project, plans: [...s.project.plans, plan] } })),
      updatePlan: (id, patch) =>
        set((s) => ({
          project: {
            ...s.project,
            plans: s.project.plans.map((p) => (p.id === id ? { ...p, ...patch } : p)),
          },
        })),
      removePlan: (id) =>
        set((s) => ({
          project: {
            ...s.project,
            plans: s.project.plans.filter((p) => p.id !== id),
            zones: s.project.zones.filter((z) => z.planId !== id),
            points: s.project.points.filter((p) => p.planId !== id),
            lines: s.project.lines.filter((l) => l.planId !== id),
            annotations: s.project.annotations.filter((a) => a.planId !== id),
          },
        })),

      addFixtureType: (f) =>
        set((s) => ({
          project: { ...s.project, fixtureLibrary: [...s.project.fixtureLibrary, f] },
        })),
      updateFixtureType: (id, patch) =>
        set((s) => ({
          project: {
            ...s.project,
            fixtureLibrary: s.project.fixtureLibrary.map((f) =>
              f.id === id ? { ...f, ...patch } : f,
            ),
          },
        })),
      removeFixtureType: (id) =>
        set((s) => ({
          project: {
            ...s.project,
            fixtureLibrary: s.project.fixtureLibrary.filter((f) => f.id !== id),
            points: s.project.points.map((p) =>
              p.fixtureTypeId === id ? { ...p, fixtureTypeId: null } : p,
            ),
            lines: s.project.lines.map((l) =>
              l.fixtureTypeId === id ? { ...l, fixtureTypeId: null } : l,
            ),
          },
        })),
      replaceFixtureLibrary: (list) =>
        set((s) => ({ project: { ...s.project, fixtureLibrary: list } })),

      addZone: (z) => set((s) => ({ project: { ...s.project, zones: [...s.project.zones, z] } })),
      updateZone: (id, patch) =>
        set((s) => ({
          project: {
            ...s.project,
            zones: s.project.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)),
          },
        })),
      removeZone: (id) =>
        set((s) => ({
          project: {
            ...s.project,
            zones: s.project.zones.filter((z) => z.id !== id),
            points: s.project.points.map((p) => (p.zoneId === id ? { ...p, zoneId: null } : p)),
            lines: s.project.lines.map((l) => (l.zoneId === id ? { ...l, zoneId: null } : l)),
          },
        })),

      addPoint: (p) => set((s) => ({ project: { ...s.project, points: [...s.project.points, p] } })),
      addPoints: (ps) =>
        set((s) => ({ project: { ...s.project, points: [...s.project.points, ...ps] } })),
      updatePoint: (id, patch) =>
        set((s) => ({
          project: {
            ...s.project,
            points: s.project.points.map((p) => (p.id === id ? { ...p, ...patch } : p)),
          },
        })),
      movePoints: (moves) =>
        set((s) => {
          const byId = new Map(moves.map((m) => [m.id, m]))
          return {
            project: {
              ...s.project,
              points: s.project.points.map((p) => {
                const m = byId.get(p.id)
                return m ? { ...p, x: m.x, y: m.y, zoneId: m.zoneId } : p
              }),
            },
          }
        }),
      // 點/線/區/標註通用刪除（§4.3#5）。若選取中含區域，比照 removeZone 語意，
      // 把該區內（且沒有被一併刪除）的點/線 zoneId 設回 null，避免留下指向已刪除區域的殘影資料。
      // 【規格未定義、自行決定】removeZone 的 cascade 規則沿用到這裡，理由：資料完整性優先。
      removeElements: (ids) =>
        set((s) => {
          const idSet = new Set(ids)
          const remainingZoneIds = new Set(
            s.project.zones.filter((z) => !idSet.has(z.id)).map((z) => z.id),
          )
          return {
            project: {
              ...s.project,
              zones: s.project.zones.filter((z) => !idSet.has(z.id)),
              points: s.project.points
                .filter((p) => !idSet.has(p.id))
                .map((p) =>
                  p.zoneId && !remainingZoneIds.has(p.zoneId) ? { ...p, zoneId: null } : p,
                ),
              lines: s.project.lines
                .filter((l) => !idSet.has(l.id))
                .map((l) =>
                  l.zoneId && !remainingZoneIds.has(l.zoneId) ? { ...l, zoneId: null } : l,
                ),
              annotations: s.project.annotations.filter((a) => !idSet.has(a.id)),
            },
          }
        }),

      addLine: (l) => set((s) => ({ project: { ...s.project, lines: [...s.project.lines, l] } })),
      updateLine: (id, patch) =>
        set((s) => ({
          project: {
            ...s.project,
            lines: s.project.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)),
          },
        })),

      addCircuit: (c) =>
        set((s) => ({ project: { ...s.project, circuits: [...s.project.circuits, c] } })),
      updateCircuit: (id, patch) =>
        set((s) => ({
          project: {
            ...s.project,
            circuits: s.project.circuits.map((c) => (c.id === id ? { ...c, ...patch } : c)),
          },
        })),
      removeCircuit: (id) =>
        set((s) => ({
          project: { ...s.project, circuits: s.project.circuits.filter((c) => c.id !== id) },
        })),

      addAnnotation: (a) =>
        set((s) => ({ project: { ...s.project, annotations: [...s.project.annotations, a] } })),
      updateAnnotation: (id, patch) =>
        set((s) => ({
          project: {
            ...s.project,
            annotations: s.project.annotations.map((a) => (a.id === id ? { ...a, ...patch } : a)),
          },
        })),

      addExtraItem: (e) =>
        set((s) => ({ project: { ...s.project, extraItems: [...s.project.extraItems, e] } })),
      updateExtraItem: (id, patch) =>
        set((s) => ({
          project: {
            ...s.project,
            extraItems: s.project.extraItems.map((e) => (e.id === id ? { ...e, ...patch } : e)),
          },
        })),
      removeExtraItem: (id) =>
        set((s) => ({
          project: { ...s.project, extraItems: s.project.extraItems.filter((e) => e.id !== id) },
        })),

      pushSnapshot: (snap) =>
        set((s) => ({
          project: { ...s.project, exportSnapshots: [...s.project.exportSnapshots, snap] },
        })),

      nextCreatedSeq: () => {
        const { project } = get()
        let max = 0
        for (const p of project.points) if (p.createdSeq > max) max = p.createdSeq
        for (const l of project.lines) if (l.createdSeq > max) max = l.createdSeq
        return max + 1
      },
    }),
    {
      partialize: (state) => ({ project: state.project }),
      limit: 50,
    },
  ),
)

export const undo = (): void => useProjectStore.temporal.getState().undo()
export const redo = (): void => useProjectStore.temporal.getState().redo()
