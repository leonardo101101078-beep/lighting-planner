// AI 草稿匯入測試（設計書 §7）：schema 驗證鎖死規則＋座標換算＋歸區/燈具寬鬆比對。
import { describe, it, expect } from 'vitest'
import { parseAiDraft } from '../src/import/aiDraft/schema'
import { importAiDraft, matchFixture } from '../src/import/aiDraft/importAiDraft'
import { seedFixtures } from '../src/data/seedFixtures'
import type { Project, Zone, FloorPlan } from '../src/domain/types'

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
    fixtureLibrary: seedFixtures.map((f) => ({ ...f })),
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
    imageDataUrl: 'data:image/jpeg;base64,',
    imageNaturalW: 1000,
    imageNaturalH: 800,
    fileName: '2F.jpg',
    sourceGrade: 'cad',
    ...overrides,
  }
}

function makeZone(overrides: Partial<Zone>): Zone {
  return {
    id: 'zoneA',
    planId: 'plan-1',
    code: 'A',
    name: '玄關+客廳',
    polygon: [],
    excluded: false,
    color: '#fff',
    ...overrides,
  }
}

describe('parseAiDraft（schema 鎖死規則）', () => {
  it('① 合法 JSON 通過驗證', () => {
    const draft = parseAiDraft({
      planName: '2F',
      zones: [{ code: 'A', name: '玄關+客廳' }],
      points: [
        {
          zoneCode: 'A',
          desc: '沙發左前角上方，離牆45cm',
          xPct: 23.0,
          yPct: 31.0,
          suggestedFixture: '輕智能 95mm/18w 防眩弧面',
          confidence: '高',
          reason: '四角主光源',
        },
      ],
    })
    expect(draft.points).toHaveLength(1)
  })

  it('② confidence 只收 高/中/低，收到數字要 throw 中文訊息', () => {
    expect(() =>
      parseAiDraft({
        planName: '2F',
        zones: [],
        points: [{ zoneCode: 'A', xPct: 10, yPct: 10, confidence: 0.9 }],
      }),
    ).toThrow(/AI 草稿 JSON 格式錯誤/)
  })

  it('③ xPct 超出 0–100 要 throw', () => {
    expect(() =>
      parseAiDraft({
        planName: '2F',
        zones: [],
        points: [{ zoneCode: 'A', xPct: 120, yPct: 10, confidence: '高' }],
      }),
    ).toThrow()
  })
})

describe('matchFixture（燈具寬鬆比對）', () => {
  it('① 規格書範例字串能對到 seed-01', () => {
    expect(matchFixture('輕智能 95mm/18w 防眩弧面', seedFixtures)).toBe('seed-01')
  })

  it('② 完全對不上的字串回傳 null', () => {
    expect(matchFixture('不存在的燈具款式XYZ', seedFixtures)).toBeNull()
  })
})

describe('importAiDraft（純函式，不寫 store）', () => {
  it('① 座標依當前底圖完整尺寸換算；zoneCode 命中；suggestedFixture 命中', () => {
    const project = makeProject({
      plans: [makePlan({})],
      zones: [makeZone({})],
    })
    const json = {
      planName: '2F',
      zones: [{ code: 'A', name: '玄關+客廳' }],
      points: [
        {
          zoneCode: 'A',
          xPct: 23,
          yPct: 31,
          suggestedFixture: '輕智能 95mm/18w 防眩弧面',
          confidence: '高',
        },
      ],
    }
    const { points, report } = importAiDraft(json, project, 'plan-1')
    expect(points).toHaveLength(1)
    expect(points[0].x).toBeCloseTo(230)
    expect(points[0].y).toBeCloseTo(248)
    expect(points[0].zoneId).toBe('zoneA')
    expect(points[0].fixtureTypeId).toBe('seed-01')
    expect(points[0].draft?.confidence).toBe('高')
    expect(report.matchedZone).toBe(1)
    expect(report.matchedFixture).toBe(1)
    expect(report.unmatchedZone).toEqual([])
    expect(report.unmatchedFixture).toEqual([])
  })

  it('② zoneCode 對不上現有區 → zoneId null 且列入未分區報告，不自動建區', () => {
    const project = makeProject({
      plans: [makePlan({})],
      zones: [makeZone({})],
    })
    const json = {
      planName: '2F',
      zones: [],
      points: [{ zoneCode: 'Z', xPct: 10, yPct: 10, confidence: '低' }],
    }
    const { points, report } = importAiDraft(json, project, 'plan-1')
    expect(points[0].zoneId).toBeNull()
    expect(report.unmatchedZone).toEqual(['Z'])
    expect(project.zones).toHaveLength(1) // 未自動建區
  })

  it('③ suggestedFixture 比不到 → fixtureTypeId null 且列入未對應燈型報告', () => {
    const project = makeProject({
      plans: [makePlan({})],
      zones: [makeZone({})],
    })
    const json = {
      planName: '2F',
      zones: [],
      points: [{ zoneCode: 'A', xPct: 10, yPct: 10, suggestedFixture: '不存在款式', confidence: '中' }],
    }
    const { points, report } = importAiDraft(json, project, 'plan-1')
    expect(points[0].fixtureTypeId).toBeNull()
    expect(report.unmatchedFixture).toEqual(['不存在款式'])
  })

  it('④ createdSeq 接續全案現有最大值遞增', () => {
    const project = makeProject({
      plans: [makePlan({})],
      zones: [makeZone({})],
      points: [
        {
          id: 'existing',
          planId: 'plan-1',
          zoneId: null,
          x: 0,
          y: 0,
          fixtureTypeId: null,
          createdSeq: 5,
        },
      ],
    })
    const json = {
      planName: '2F',
      zones: [],
      points: [
        { zoneCode: 'A', xPct: 1, yPct: 1, confidence: '高' },
        { zoneCode: 'A', xPct: 2, yPct: 2, confidence: '高' },
      ],
    }
    const { points } = importAiDraft(json, project, 'plan-1')
    expect(points[0].createdSeq).toBe(6)
    expect(points[1].createdSeq).toBe(7)
  })

  it('⑤ 找不到目標樓層要 throw 中文訊息', () => {
    const project = makeProject({})
    const json = { planName: '2F', zones: [], points: [] }
    expect(() => importAiDraft(json, project, 'no-such-plan')).toThrow(/找不到目標樓層/)
  })
})
