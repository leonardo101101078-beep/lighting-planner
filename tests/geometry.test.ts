import { describe, it, expect } from 'vitest'
import { dist, polylineLength, shoelaceArea, pointInPolygon, bbox } from '../src/domain/geometry'
import type { XY } from '../src/domain/types'

describe('dist', () => {
  it('計算兩點歐氏距離', () => {
    expect(dist({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
  })
})

describe('polylineLength', () => {
  it('折線總長 = 逐段距離加總', () => {
    const vertices: XY[] = [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 3, y: 4 },
    ]
    expect(polylineLength(vertices)).toBe(7)
  })

  it('單點或空陣列長度為 0', () => {
    expect(polylineLength([])).toBe(0)
    expect(polylineLength([{ x: 1, y: 1 }])).toBe(0)
  })
})

describe('shoelaceArea', () => {
  it('矩形面積', () => {
    const rect: XY[] = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
      { x: 0, y: 5 },
    ]
    expect(shoelaceArea(rect)).toBe(50)
  })

  it('三角形面積', () => {
    const tri: XY[] = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 0, y: 3 },
    ]
    expect(shoelaceArea(tri)).toBe(6)
  })

  it('頂點順序反轉仍取絕對值', () => {
    const rectCw: XY[] = [
      { x: 0, y: 0 },
      { x: 0, y: 5 },
      { x: 10, y: 5 },
      { x: 10, y: 0 },
    ]
    expect(shoelaceArea(rectCw)).toBe(50)
  })
})

describe('pointInPolygon', () => {
  const square: XY[] = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ]

  it('內部點回傳 true', () => {
    expect(pointInPolygon({ x: 5, y: 5 }, square)).toBe(true)
  })

  it('外部點回傳 false', () => {
    expect(pointInPolygon({ x: 15, y: 5 }, square)).toBe(false)
  })

  it('邊界附近（略內、略外）判斷符合 ray casting 行為', () => {
    expect(pointInPolygon({ x: 0.01, y: 5 }, square)).toBe(true)
    expect(pointInPolygon({ x: -0.01, y: 5 }, square)).toBe(false)
  })
})

describe('bbox', () => {
  it('回傳點集合外接矩形', () => {
    const points: XY[] = [
      { x: 2, y: 3 },
      { x: -1, y: 5 },
      { x: 8, y: -2 },
    ]
    expect(bbox(points)).toEqual({ minX: -1, minY: -2, maxX: 8, maxY: 5 })
  })
})
