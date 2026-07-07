// 三處一致的架構保證：summary.ts / validate.ts 單元測試（設計書 §6.0、§10-F）。
import { describe, it, expect } from 'vitest'
import { buildQuantitySummary } from '../src/domain/summary'
import { validateForExport } from '../src/domain/validate'
import type { FixtureType, FloorPlan, LightPoint, LineFixture, Project, Zone } from '../src/domain/types'

function makeProject(overrides: Partial<Project>): Project {
  return {
    schemaVersion: 1,
    id: 'project-1',
    meta: {
      customerName: '測試客戶',
      handler: '測試承辦',
      companyName: '康寶結構化佈線有限公司',
      versionN: 1,
      deliveryDateISO: '2026-07-07',
      basicRequirements: [],
      proposalPoints: [],
    },
    plans: [],
    fixtureLibrary: [],
    zones: [],
    points: [],
    lines: [],
    circuits: [],
    annotations: [],
    extraItems: [],
    exportSnapshots: [],
    ...overrides,
  }
}

function makePlan(overrides: Partial<FloorPlan>): FloorPlan {
  return {
    id: 'plan-1',
    name: '2F',
    imageDataUrl: '',
    imageNaturalW: 2000,
    imageNaturalH: 1500,
    fileName: 'plan.jpg',
    sourceGrade: 'cad',
    ...overrides,
  }
}

function makeZone(overrides: Partial<Zone>): Zone {
  return {
    id: 'zone-1',
    planId: 'plan-1',
    code: 'A',
    name: '測試區',
    polygon: [],
    excluded: false,
    color: '#fff',
    ...overrides,
  }
}

function makeFixture(overrides: Partial<FixtureType>): FixtureType {
  return {
    id: 'fixture-1',
    shape: 'point',
    series: '輕智能系列',
    styleName: '高亮透鏡A款',
    holeMm: 75,
    watt: 10,
    lumen: 900,
    colorControl: '遙控調色',
    minCeilingDepthCm: 8,
    dotColor: '#FF4136',
    saleUnit: '只',
    ...overrides,
  }
}

function makePoint(overrides: Partial<LightPoint>): LightPoint {
  return {
    id: 'point-1',
    planId: 'plan-1',
    zoneId: 'zone-1',
    x: 0,
    y: 0,
    fixtureTypeId: 'fixture-1',
    createdSeq: 1,
    ...overrides,
  }
}

function makeLine(overrides: Partial<LineFixture>): LineFixture {
  return {
    id: 'line-1',
    planId: 'plan-1',
    zoneId: 'zone-1',
    vertices: [],
    fixtureTypeId: 'fixture-1',
    createdSeq: 1,
    ...overrides,
  }
}

describe('buildQuantitySummary', () => {
  // 假 project：2 區（玄關+客廳／餐廳）＋ 1 排除區（衛浴）＋ 2 款燈（一般款 fx-a、自購 notCharged 款 fx-b）
  const plan = makePlan({})
  const zoneA = makeZone({ id: 'zoneA', code: 'A', name: '玄關+客廳' })
  const zoneB = makeZone({ id: 'zoneB', code: 'B', name: '餐廳' })
  const zoneExcluded = makeZone({ id: 'zoneExcl', code: 'C', name: '衛浴', excluded: true })

  const fxA = makeFixture({ id: 'fx-a' })
  const fxB = makeFixture({
    id: 'fx-b',
    series: '客戶自購',
    styleName: '餐吊燈',
    holeMm: undefined,
    watt: 0,
    notCharged: true,
  })

  const points: LightPoint[] = [
    makePoint({ id: 'p1', zoneId: 'zoneA', fixtureTypeId: 'fx-a', createdSeq: 1 }),
    makePoint({ id: 'p2', zoneId: 'zoneA', fixtureTypeId: 'fx-a', createdSeq: 2 }),
    makePoint({ id: 'p3', zoneId: 'zoneB', fixtureTypeId: 'fx-a', createdSeq: 3 }),
    // draft 草稿點：不進 rows
    makePoint({
      id: 'pDraft',
      zoneId: 'zoneA',
      fixtureTypeId: 'fx-a',
      createdSeq: 4,
      draft: { confidence: '低' },
    }),
    // 排除區內的點：不進 rows
    makePoint({ id: 'pExcluded', zoneId: 'zoneExcl', fixtureTypeId: 'fx-a', createdSeq: 5 }),
    // 未指定型號：不進 rows
    makePoint({ id: 'pNoFixture', zoneId: 'zoneA', fixtureTypeId: null, createdSeq: 6 }),
    // notCharged 款
    makePoint({ id: 'pNotCharged', zoneId: 'zoneA', fixtureTypeId: 'fx-b', createdSeq: 7 }),
  ]

  const project = makeProject({
    plans: [plan],
    zones: [zoneA, zoneB, zoneExcluded],
    fixtureLibrary: [fxA, fxB],
    points,
  })

  const summary = buildQuantitySummary(project)

  it('不變量：Σ(rows[].perZone[].qty)（點狀）＝ 畫布上非排除、非草稿、有型號的點數', () => {
    const expectedCount = points.filter(
      (p) => !p.draft && p.fixtureTypeId != null && p.zoneId !== 'zoneExcl',
    ).length // p1,p2,p3,pNotCharged = 4
    const actualCount = summary.rows.reduce(
      (sum, row) => sum + row.perZone.reduce((s, z) => s + z.qty, 0),
      0,
    )
    expect(expectedCount).toBe(4)
    expect(actualCount).toBe(expectedCount)
  })

  it('排除區點不進 rows；draft 點不進 rows', () => {
    const fxARow = summary.rows.find((r) => r.fixtureTypeId === 'fx-a')
    expect(fxARow).toBeDefined()
    expect(fxARow!.totalQty).toBe(3) // p1,p2,p3；pDraft、pExcluded 不算
    expect(fxARow!.perZone.find((z) => z.zoneId === 'zoneExcl')).toBeUndefined()
  })

  it('notCharged 品項照樣出 row、notCharged 旗標為 true', () => {
    const fxBRow = summary.rows.find((r) => r.fixtureTypeId === 'fx-b')
    expect(fxBRow).toBeDefined()
    expect(fxBRow!.notCharged).toBe(true)
    expect(fxBRow!.totalQty).toBe(1)
  })

  it("zoneNote 格式如 '玄關+客廳2、餐廳1'", () => {
    const fxARow = summary.rows.find((r) => r.fixtureTypeId === 'fx-a')
    expect(fxARow!.zoneNote).toBe('玄關+客廳2、餐廳1')
  })

  it("displayName 含 holeMm/watt，格式 '{series} {styleName} {holeMm}mm/{watt}w'", () => {
    const fxARow = summary.rows.find((r) => r.fixtureTypeId === 'fx-a')
    expect(fxARow!.displayName).toBe('輕智能系列 高亮透鏡A款 75mm/10w')
  })

  it("無 holeMm 時 displayName 格式為 '{series} {styleName} {watt}w'", () => {
    const fxBRow = summary.rows.find((r) => r.fixtureTypeId === 'fx-b')
    expect(fxBRow!.displayName).toBe('客戶自購 餐吊燈 0w')
  })
})

describe('validateForExport', () => {
  it('unzoned（error）：zoneId 為 null 的非草稿點', () => {
    const project = makeProject({
      plans: [makePlan({})],
      zones: [makeZone({ id: 'zoneA' })],
      fixtureLibrary: [makeFixture({ id: 'fx-a' })],
      points: [makePoint({ id: 'pUnzoned', zoneId: null, fixtureTypeId: 'fx-a' })],
    })
    const issues = validateForExport(project)
    const issue = issues.find((i) => i.code === 'unzoned')
    expect(issue).toBeDefined()
    expect(issue!.level).toBe('error')
    expect(issue!.elementIds).toContain('pUnzoned')
  })

  it('no-fixture（error）：fixtureTypeId 為 null 的非草稿點', () => {
    const project = makeProject({
      plans: [makePlan({})],
      zones: [makeZone({ id: 'zoneA' })],
      fixtureLibrary: [makeFixture({ id: 'fx-a' })],
      points: [makePoint({ id: 'pNoFixture', zoneId: 'zoneA', fixtureTypeId: null })],
    })
    const issues = validateForExport(project)
    const issue = issues.find((i) => i.code === 'no-fixture')
    expect(issue).toBeDefined()
    expect(issue!.level).toBe('error')
    expect(issue!.elementIds).toContain('pNoFixture')
  })

  it('excluded-has-points（warn）：排除區含 N 點', () => {
    const project = makeProject({
      plans: [makePlan({})],
      zones: [makeZone({ id: 'zoneExcl', name: '衛浴', excluded: true })],
      fixtureLibrary: [makeFixture({ id: 'fx-a' })],
      points: [makePoint({ id: 'pInExcl', zoneId: 'zoneExcl', fixtureTypeId: 'fx-a' })],
    })
    const issues = validateForExport(project)
    const issue = issues.find((i) => i.code === 'excluded-has-points')
    expect(issue).toBeDefined()
    expect(issue!.level).toBe('warn')
    expect(issue!.elementIds).toContain('pInExcl')
  })

  it('line-uncalibrated（warn）：某層有線燈但該層無 calibration', () => {
    const project = makeProject({
      plans: [makePlan({ calibration: undefined })],
      zones: [makeZone({ id: 'zoneA' })],
      fixtureLibrary: [makeFixture({ id: 'fx-line', shape: 'line', saleUnit: '式' })],
      lines: [makeLine({ id: 'lineNoCalib', zoneId: 'zoneA', fixtureTypeId: 'fx-line' })],
    })
    const issues = validateForExport(project)
    const issue = issues.find((i) => i.code === 'line-uncalibrated')
    expect(issue).toBeDefined()
    expect(issue!.level).toBe('warn')
    expect(issue!.elementIds).toContain('lineNoCalib')
  })

  it('depth-violation（warn）：fixture.minCeilingDepthCm 超過 zone.ceilingDepthCm', () => {
    const project = makeProject({
      plans: [makePlan({})],
      zones: [makeZone({ id: 'zoneA', ceilingDepthCm: 10 })],
      fixtureLibrary: [makeFixture({ id: 'fx-deep', minCeilingDepthCm: 15 })],
      points: [makePoint({ id: 'pDeep', zoneId: 'zoneA', fixtureTypeId: 'fx-deep' })],
    })
    const issues = validateForExport(project)
    const issue = issues.find((i) => i.code === 'depth-violation')
    expect(issue).toBeDefined()
    expect(issue!.level).toBe('warn')
    expect(issue!.elementIds).toContain('pDeep')
  })

  it('uneven-spacing（warn）：同區同款 ≥3 顆同排、間距 max/min > 1.15', () => {
    const project = makeProject({
      plans: [makePlan({ imageNaturalW: 1000 })],
      zones: [makeZone({ id: 'zoneA' })],
      fixtureLibrary: [makeFixture({ id: 'fx-a' })],
      points: [
        // 同 y（完全對齊），x 間距 100 / 200，比值 2 > 1.15
        makePoint({ id: 'pRow1', zoneId: 'zoneA', fixtureTypeId: 'fx-a', x: 0, y: 500, createdSeq: 1 }),
        makePoint({ id: 'pRow2', zoneId: 'zoneA', fixtureTypeId: 'fx-a', x: 100, y: 500, createdSeq: 2 }),
        makePoint({ id: 'pRow3', zoneId: 'zoneA', fixtureTypeId: 'fx-a', x: 300, y: 500, createdSeq: 3 }),
      ],
    })
    const issues = validateForExport(project)
    const issue = issues.find((i) => i.code === 'uneven-spacing')
    expect(issue).toBeDefined()
    expect(issue!.level).toBe('warn')
    expect(issue!.elementIds).toEqual(expect.arrayContaining(['pRow1', 'pRow2', 'pRow3']))
  })
})
