// 線狀燈具進位到銷售單位（燈帶整包）＋未校準行為，鎖 §6.0「進位到銷售單位」規則。
import { describe, it, expect } from 'vitest'
import { buildQuantitySummary } from '../src/domain/summary'
import { validateForExport } from '../src/domain/validate'
import type { FixtureType, FloorPlan, LineFixture, Project, Zone } from '../src/domain/types'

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

// 校準令 pxPerCm = 10：dist(p1,p2)=1000px，realLengthCm=100 → 1000/100=10
function makePlan(overrides: Partial<FloorPlan>): FloorPlan {
  return {
    id: 'plan-1',
    name: '2F',
    imageDataUrl: '',
    imageNaturalW: 2000,
    imageNaturalH: 1500,
    fileName: 'plan.jpg',
    sourceGrade: 'cad',
    calibration: { p1: { x: 0, y: 0 }, p2: { x: 1000, y: 0 }, realLengthCm: 100 },
    ...overrides,
  }
}

function makeZone(overrides: Partial<Zone>): Zone {
  return {
    id: 'zone-1',
    planId: 'plan-1',
    code: 'A',
    name: '客廳',
    polygon: [],
    excluded: false,
    color: '#fff',
    ...overrides,
  }
}

function makeLightStripFixture(overrides: Partial<FixtureType>): FixtureType {
  return {
    id: 'fixture-strip',
    shape: 'line',
    series: '鋁條燈',
    styleName: 'SMD 12V',
    watt: 10,
    lumen: 800,
    colorControl: '開關切色',
    minCeilingDepthCm: 0,
    dotColor: '#22D3EE',
    saleUnit: '包',
    packLengthM: 10,
    ...overrides,
  }
}

function makeLine(overrides: Partial<LineFixture>): LineFixture {
  return {
    id: 'line-1',
    planId: 'plan-1',
    zoneId: 'zone-1',
    vertices: [],
    fixtureTypeId: 'fixture-strip',
    createdSeq: 1,
    ...overrides,
  }
}

describe('線狀燈具進位（已校準）', () => {
  it('折線實長 8.25m → 進位 1 包，actualLengthM ≈ 8.25', () => {
    const plan = makePlan({})
    const zone = makeZone({})
    const fixture = makeLightStripFixture({})
    // pxPerCm=10 → 8.25m = 825cm = 8250px
    const line = makeLine({ vertices: [{ x: 0, y: 0 }, { x: 8250, y: 0 }] })
    const project = makeProject({
      plans: [plan],
      zones: [zone],
      fixtureLibrary: [fixture],
      lines: [line],
    })

    const summary = buildQuantitySummary(project)
    expect(summary.rows).toHaveLength(1)
    expect(summary.rows[0].totalQty).toBe(1)
    expect(summary.rows[0].actualLengthM).toBeCloseTo(8.25, 2)
  })

  it('兩段合計 12m → 進位 2 包', () => {
    const plan = makePlan({})
    const zone = makeZone({})
    const fixture = makeLightStripFixture({})
    // 每段 6m = 600cm = 6000px
    const lineA = makeLine({ id: 'line-a', vertices: [{ x: 0, y: 0 }, { x: 6000, y: 0 }], createdSeq: 1 })
    const lineB = makeLine({ id: 'line-b', vertices: [{ x: 0, y: 100 }, { x: 6000, y: 100 }], createdSeq: 2 })
    const project = makeProject({
      plans: [plan],
      zones: [zone],
      fixtureLibrary: [fixture],
      lines: [lineA, lineB],
    })

    const summary = buildQuantitySummary(project)
    expect(summary.rows).toHaveLength(1)
    expect(summary.rows[0].totalQty).toBe(2)
    expect(summary.rows[0].actualLengthM).toBeCloseTo(12, 2)
  })
})

describe('線狀燈具（未校準）', () => {
  it('該樓層未校準 → totalQty 與 actualLengthM 皆為 NaN，validate 出 line-uncalibrated 警告', () => {
    const plan = makePlan({ calibration: undefined })
    const zone = makeZone({})
    const fixture = makeLightStripFixture({})
    const line = makeLine({ vertices: [{ x: 0, y: 0 }, { x: 8250, y: 0 }] })
    const project = makeProject({
      plans: [plan],
      zones: [zone],
      fixtureLibrary: [fixture],
      lines: [line],
    })

    const summary = buildQuantitySummary(project)
    expect(summary.rows).toHaveLength(1)
    expect(Number.isNaN(summary.rows[0].totalQty)).toBe(true)
    expect(Number.isNaN(summary.rows[0].actualLengthM)).toBe(true)

    const issues = validateForExport(project)
    const uncalibrated = issues.find((i) => i.code === 'line-uncalibrated')
    expect(uncalibrated).toBeDefined()
    expect(uncalibrated?.level).toBe('warn')
    expect(uncalibrated?.elementIds).toContain('line-1')
  })
})
