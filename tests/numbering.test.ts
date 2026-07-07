import { describe, it, expect } from 'vitest'
import { buildDisplayNumbers } from '../src/domain/numbering'
import type { Project, Zone, LightPoint, LineFixture } from '../src/domain/types'

// 測試用最小 Project 產生器，未使用到的欄位補齊必要空值即可。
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

function makePoint(overrides: Partial<LightPoint>): LightPoint {
  return {
    id: 'point-1',
    planId: 'plan-1',
    zoneId: null,
    x: 0,
    y: 0,
    fixtureTypeId: null,
    createdSeq: 0,
    ...overrides,
  }
}

function makeLine(overrides: Partial<LineFixture>): LineFixture {
  return {
    id: 'line-1',
    planId: 'plan-1',
    zoneId: null,
    vertices: [],
    fixtureTypeId: null,
    createdSeq: 0,
    ...overrides,
  }
}

describe('buildDisplayNumbers', () => {
  it('① 同區內按 createdSeq 排序、序號補零兩位', () => {
    const zoneA = makeZone({ id: 'zoneA', code: 'A' })
    const project = makeProject({
      zones: [zoneA],
      points: [
        makePoint({ id: 'p1', zoneId: 'zoneA', createdSeq: 3 }),
        makePoint({ id: 'p2', zoneId: 'zoneA', createdSeq: 1 }),
        makePoint({ id: 'p3', zoneId: 'zoneA', createdSeq: 2 }),
      ],
    })
    const numbers = buildDisplayNumbers(project)
    expect(numbers.get('p2')).toBe('A-01')
    expect(numbers.get('p3')).toBe('A-02')
    expect(numbers.get('p1')).toBe('A-03')
  })

  it('② 刪除中間點後重算序號自動遞補', () => {
    const zoneA = makeZone({ id: 'zoneA', code: 'A' })
    const before = makeProject({
      zones: [zoneA],
      points: [
        makePoint({ id: 'p1', zoneId: 'zoneA', createdSeq: 1 }),
        makePoint({ id: 'p2', zoneId: 'zoneA', createdSeq: 2 }),
        makePoint({ id: 'p3', zoneId: 'zoneA', createdSeq: 3 }),
        makePoint({ id: 'p4', zoneId: 'zoneA', createdSeq: 4 }),
      ],
    })
    const beforeNumbers = buildDisplayNumbers(before)
    expect(beforeNumbers.get('p3')).toBe('A-03')
    expect(beforeNumbers.get('p4')).toBe('A-04')

    // 刪除 p3（原 A-03）
    const after = makeProject({
      zones: [zoneA],
      points: before.points.filter((p) => p.id !== 'p3'),
    })
    const afterNumbers = buildDisplayNumbers(after)
    expect(afterNumbers.get('p1')).toBe('A-01')
    expect(afterNumbers.get('p2')).toBe('A-02')
    expect(afterNumbers.get('p4')).toBe('A-03') // 原 A-04 遞補為 A-03
    expect(afterNumbers.has('p3')).toBe(false)
  })

  it('③ 點移到另一區後兩區重編', () => {
    const zoneA = makeZone({ id: 'zoneA', code: 'A' })
    const zoneB = makeZone({ id: 'zoneB', code: 'B' })
    const before = makeProject({
      zones: [zoneA, zoneB],
      points: [
        makePoint({ id: 'p1', zoneId: 'zoneA', createdSeq: 1 }),
        makePoint({ id: 'p2', zoneId: 'zoneA', createdSeq: 2 }),
        makePoint({ id: 'p3', zoneId: 'zoneB', createdSeq: 3 }),
      ],
    })
    expect(buildDisplayNumbers(before).get('p2')).toBe('A-02')

    // p2 從 A 移到 B
    const after = makeProject({
      zones: [zoneA, zoneB],
      points: before.points.map((p) => (p.id === 'p2' ? { ...p, zoneId: 'zoneB' } : p)),
    })
    const afterNumbers = buildDisplayNumbers(after)
    expect(afterNumbers.get('p1')).toBe('A-01') // A 區只剩 p1，重編為 A-01
    expect(afterNumbers.get('p2')).toBe('B-01') // B 區按 createdSeq：p2(2) 在 p3(3) 之前
    expect(afterNumbers.get('p3')).toBe('B-02')
  })

  it('④ zoneId 為 null 走未分區桶，前綴為「未」', () => {
    const project = makeProject({
      zones: [],
      points: [
        makePoint({ id: 'p1', zoneId: null, createdSeq: 2 }),
        makePoint({ id: 'p2', zoneId: null, createdSeq: 1 }),
      ],
    })
    const numbers = buildDisplayNumbers(project)
    expect(numbers.get('p2')).toBe('未-01')
    expect(numbers.get('p1')).toBe('未-02')
  })

  it('⑤ 同區內點與線合併，按 createdSeq 共用同一編號序列', () => {
    const zoneA = makeZone({ id: 'zoneA', code: 'A' })
    const project = makeProject({
      zones: [zoneA],
      points: [
        makePoint({ id: 'p1', zoneId: 'zoneA', createdSeq: 1 }),
        makePoint({ id: 'p3', zoneId: 'zoneA', createdSeq: 3 }),
      ],
      lines: [
        makeLine({ id: 'l1', zoneId: 'zoneA', createdSeq: 2 }),
      ],
    })
    const numbers = buildDisplayNumbers(project)
    expect(numbers.get('p1')).toBe('A-01')
    expect(numbers.get('l1')).toBe('A-02')
    expect(numbers.get('p3')).toBe('A-03')
  })
})
