// 純幾何函式。禁止 import React/zustand/任何框架，只准 import './types'
import type { XY } from './types'

/** 兩點距離 */
export function dist(a: XY, b: XY): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

/** 折線總長（逐段距離加總） */
export function polylineLength(vertices: XY[]): number {
  let total = 0
  for (let i = 1; i < vertices.length; i++) {
    total += dist(vertices[i - 1], vertices[i])
  }
  return total
}

/** 多邊形面積（shoelace 公式，取絕對值，單位 px²） */
export function shoelaceArea(polygon: XY[]): number {
  const n = polygon.length
  if (n < 3) return 0
  let sum = 0
  for (let i = 0; i < n; i++) {
    const p1 = polygon[i]
    const p2 = polygon[(i + 1) % n]
    sum += p1.x * p2.y - p2.x * p1.y
  }
  return Math.abs(sum) / 2
}

/** 點是否在多邊形內（ray casting） */
export function pointInPolygon(p: XY, polygon: XY[]): boolean {
  let inside = false
  const n = polygon.length
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y
    const xj = polygon[j].x, yj = polygon[j].y
    const intersect =
      yi > p.y !== yj > p.y &&
      p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

/** 點集合的外接矩形 */
export function bbox(points: XY[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of points) {
    if (p.x < minX) minX = p.x
    if (p.y < minY) minY = p.y
    if (p.x > maxX) maxX = p.x
    if (p.y > maxY) maxY = p.y
  }
  return { minX, minY, maxX, maxY }
}
