import { describe, it, expect } from 'vitest'
import { computeChangeSummary, formatChangeSummaryText } from '../src/domain/diff'
import type { ChangeSummaryContext } from '../src/domain/diff'
import type { ExportSnapshot } from '../src/domain/types'

// 測試用最小 ExportSnapshot 產生器。
function makeSnapshot(overrides: Partial<ExportSnapshot>): ExportSnapshot {
  return {
    versionN: 1,
    dateISO: '2026-07-07',
    points: [],
    lines: [],
    ...overrides,
  }
}

// 測試用最小 ctx 產生器，各 Map 用傳入 entries 建構。
function makeCtx(overrides: Partial<ChangeSummaryContext>): ChangeSummaryContext {
  return {
    zoneCodeById: new Map(),
    fixtureNameById: new Map(),
    numbersPrev: new Map(),
    numbersCurr: new Map(),
    ...overrides,
  }
}

describe('computeChangeSummary', () => {
  it('① 新增：curr 有 prev 無 → added entry，序號用 numbersCurr、附型號名稱', () => {
    const prev = makeSnapshot({ versionN: 1, points: [] })
    const curr = makeSnapshot({
      versionN: 2,
      points: [{ id: 'p1', zoneId: 'zoneA', x: 100, y: 100, fixtureTypeId: 'fx2' }],
    })
    const ctx = makeCtx({
      fixtureNameById: new Map([['fx2', '輕智能系列 投射款']]),
      numbersCurr: new Map([['p1', 'A-05']]),
    })
    const cs = computeChangeSummary(prev, curr, ctx)
    expect(cs.entries).toEqual([{ kind: 'added', elementId: 'p1', description: 'A-05 新增（輕智能系列 投射款）' }])
  })

  it('② 刪除：prev 有 curr 無 → removed entry，序號用 numbersPrev', () => {
    const prev = makeSnapshot({
      versionN: 1,
      points: [{ id: 'p1', zoneId: 'zoneB', x: 0, y: 0, fixtureTypeId: 'fx1' }],
    })
    const curr = makeSnapshot({ versionN: 2, points: [] })
    const ctx = makeCtx({ numbersPrev: new Map([['p1', 'B-02']]) })
    const cs = computeChangeSummary(prev, curr, ctx)
    expect(cs.entries).toEqual([{ kind: 'removed', elementId: 'p1', description: 'B-02 刪除' }])
  })

  it('③ 移動：位移 >30px 判定，序號兩版不同時附「（原 X）」', () => {
    const prev = makeSnapshot({
      versionN: 1,
      points: [{ id: 'p1', zoneId: 'zoneB', x: 0, y: 0, fixtureTypeId: 'fx1' }],
    })
    const curr = makeSnapshot({
      versionN: 2,
      points: [{ id: 'p1', zoneId: 'zoneA', x: 40, y: 0, fixtureTypeId: 'fx1' }], // dist = 40 > 30
    })
    const ctx = makeCtx({
      numbersPrev: new Map([['p1', 'B-02']]),
      numbersCurr: new Map([['p1', 'A-03']]),
    })
    const cs = computeChangeSummary(prev, curr, ctx)
    expect(cs.entries).toEqual([{ kind: 'moved', elementId: 'p1', description: 'A-03（原 B-02）移動' }])
  })

  it('④ 邊界：位移剛好 30px 不判定為移動', () => {
    const prev = makeSnapshot({
      versionN: 1,
      points: [{ id: 'p1', zoneId: 'zoneA', x: 0, y: 0, fixtureTypeId: 'fx1' }],
    })
    const curr = makeSnapshot({
      versionN: 2,
      points: [{ id: 'p1', zoneId: 'zoneA', x: 30, y: 0, fixtureTypeId: 'fx1' }], // dist = 30，不 >30
    })
    const ctx = makeCtx({
      numbersPrev: new Map([['p1', 'A-01']]),
      numbersCurr: new Map([['p1', 'A-01']]),
    })
    const cs = computeChangeSummary(prev, curr, ctx)
    expect(cs.entries).toEqual([])
  })

  it('④b 邊界：位移 30.01px 判定為移動', () => {
    const prev = makeSnapshot({
      versionN: 1,
      points: [{ id: 'p1', zoneId: 'zoneA', x: 0, y: 0, fixtureTypeId: 'fx1' }],
    })
    const curr = makeSnapshot({
      versionN: 2,
      points: [{ id: 'p1', zoneId: 'zoneA', x: 30.01, y: 0, fixtureTypeId: 'fx1' }],
    })
    const ctx = makeCtx({
      numbersPrev: new Map([['p1', 'A-01']]),
      numbersCurr: new Map([['p1', 'A-01']]),
    })
    const cs = computeChangeSummary(prev, curr, ctx)
    expect(cs.entries).toEqual([{ kind: 'moved', elementId: 'p1', description: 'A-01 移動' }])
  })

  it('⑤ 換型：fixtureTypeId 不同 → retyped entry，顯示 from → to', () => {
    const prev = makeSnapshot({
      versionN: 1,
      points: [{ id: 'p1', zoneId: 'zoneA', x: 0, y: 0, fixtureTypeId: 'fx1' }],
    })
    const curr = makeSnapshot({
      versionN: 2,
      points: [{ id: 'p1', zoneId: 'zoneA', x: 0, y: 0, fixtureTypeId: 'fx3' }],
    })
    const ctx = makeCtx({
      fixtureNameById: new Map([
        ['fx1', '防眩弧面款'],
        ['fx3', '高亮透鏡A款'],
      ]),
      numbersPrev: new Map([['p1', 'A-01']]),
      numbersCurr: new Map([['p1', 'A-01']]),
    })
    const cs = computeChangeSummary(prev, curr, ctx)
    expect(cs.entries).toEqual([
      { kind: 'retyped', elementId: 'p1', description: 'A-01 換型：防眩弧面款 → 高亮透鏡A款' },
    ])
  })

  it('⑥ 移動＋換型同一點 → 兩條 entry（先 moved 後 retyped）', () => {
    const prev = makeSnapshot({
      versionN: 1,
      points: [{ id: 'p1', zoneId: 'zoneB', x: 0, y: 0, fixtureTypeId: 'fx1' }],
    })
    const curr = makeSnapshot({
      versionN: 2,
      points: [{ id: 'p1', zoneId: 'zoneA', x: 50, y: 0, fixtureTypeId: 'fx3' }],
    })
    const ctx = makeCtx({
      fixtureNameById: new Map([
        ['fx1', '防眩弧面款'],
        ['fx3', '高亮透鏡A款'],
      ]),
      numbersPrev: new Map([['p1', 'B-02']]),
      numbersCurr: new Map([['p1', 'A-03']]),
    })
    const cs = computeChangeSummary(prev, curr, ctx)
    expect(cs.entries).toEqual([
      { kind: 'moved', elementId: 'p1', description: 'A-03（原 B-02）移動' },
      { kind: 'retyped', elementId: 'p1', description: 'A-03（原 B-02）換型：防眩弧面款 → 高亮透鏡A款' },
    ])
  })

  it('⑦ 線：無座標不判斷移動，僅新增/刪除/換型', () => {
    const prev = makeSnapshot({
      versionN: 1,
      lines: [{ id: 'l1', zoneId: 'zoneA', fixtureTypeId: 'fx9', lengthCm: 500 }],
    })
    const curr = makeSnapshot({
      versionN: 2,
      lines: [{ id: 'l1', zoneId: 'zoneA', fixtureTypeId: 'fx10', lengthCm: 500 }],
    })
    const ctx = makeCtx({
      fixtureNameById: new Map([
        ['fx9', '鋁條燈 SMD 12V'],
        ['fx10', '磁吸軌道燈組'],
      ]),
      numbersPrev: new Map([['l1', 'A-01']]),
      numbersCurr: new Map([['l1', 'A-01']]),
    })
    const cs = computeChangeSummary(prev, curr, ctx)
    expect(cs.entries).toEqual([
      { kind: 'retyped', elementId: 'l1', description: 'A-01 換型：鋁條燈 SMD 12V → 磁吸軌道燈組' },
    ])
  })

  it('⑧ 數量統計：按 fixtureTypeId 統計 prev/curr 數量差（含線），只列有變化者', () => {
    const prev = makeSnapshot({
      versionN: 1,
      points: [
        { id: 'p1', zoneId: 'zoneA', x: 0, y: 0, fixtureTypeId: 'fx1' },
        { id: 'p2', zoneId: 'zoneA', x: 0, y: 0, fixtureTypeId: 'fx1' },
      ],
      lines: [{ id: 'l1', zoneId: 'zoneA', fixtureTypeId: 'fx9', lengthCm: 500 }],
    })
    const curr = makeSnapshot({
      versionN: 2,
      points: [
        { id: 'p1', zoneId: 'zoneA', x: 0, y: 0, fixtureTypeId: 'fx1' },
        { id: 'p2', zoneId: 'zoneA', x: 0, y: 0, fixtureTypeId: 'fx1' },
        { id: 'p3', zoneId: 'zoneA', x: 0, y: 0, fixtureTypeId: 'fx1' },
      ],
      lines: [{ id: 'l1', zoneId: 'zoneA', fixtureTypeId: 'fx9', lengthCm: 500 }], // 未變
    })
    const ctx = makeCtx({
      fixtureNameById: new Map([
        ['fx1', '輕智能系列 防眩弧面款'],
        ['fx9', '鋁條燈 SMD 12V'],
      ]),
      numbersCurr: new Map([['p3', 'A-03']]),
    })
    const cs = computeChangeSummary(prev, curr, ctx)
    expect(cs.qtyChanges).toEqual([{ fixtureName: '輕智能系列 防眩弧面款', from: 2, to: 3 }])
  })

  it('⑨ 無差異：entries 與 qtyChanges 皆空', () => {
    const snapshot: ExportSnapshot['points'][number] = { id: 'p1', zoneId: 'zoneA', x: 10, y: 10, fixtureTypeId: 'fx1' }
    const prev = makeSnapshot({ versionN: 1, points: [snapshot] })
    const curr = makeSnapshot({ versionN: 2, points: [{ ...snapshot }] })
    const ctx = makeCtx({
      numbersPrev: new Map([['p1', 'A-01']]),
      numbersCurr: new Map([['p1', 'A-01']]),
    })
    const cs = computeChangeSummary(prev, curr, ctx)
    expect(cs.entries).toEqual([])
    expect(cs.qtyChanges).toEqual([])
  })
})

describe('formatChangeSummaryText', () => {
  it('① 無變更時輸出提示句', () => {
    const cs = { versionFrom: 1, versionTo: 2, entries: [], qtyChanges: [] }
    const text = formatChangeSummaryText(cs, { customerName: '張志捷', dateISO: '2026-07-07' })
    expect(text).toBe('張志捷 燈材方案 第1版 → 第2版 變更摘要（2026/07/07）\n本版與上一版點位無差異')
  })

  it('② 有變更時列出標題、逐條 entries、空行、數量變化', () => {
    const cs = {
      versionFrom: 1,
      versionTo: 2,
      entries: [
        { kind: 'moved' as const, elementId: 'p1', description: 'A-03（原 B-02）移動' },
        { kind: 'added' as const, elementId: 'p2', description: 'A-05 新增（輕智能系列 投射款）' },
      ],
      qtyChanges: [{ fixtureName: '輕智能系列 投射款', from: 4, to: 5 }],
    }
    const text = formatChangeSummaryText(cs, { customerName: '張志捷', dateISO: '2026-07-07' })
    expect(text).toBe(
      [
        '張志捷 燈材方案 第1版 → 第2版 變更摘要（2026/07/07）',
        'A-03（原 B-02）移動',
        'A-05 新增（輕智能系列 投射款）',
        '',
        '數量變化：',
        '輕智能系列 投射款：4 → 5',
      ].join('\n'),
    )
  })
})
