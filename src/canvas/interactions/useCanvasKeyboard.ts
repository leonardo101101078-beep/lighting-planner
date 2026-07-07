// window 全域鍵盤處理：Delete/Backspace 刪選取（或繪製中退頂點）、Esc 語意鏈、
// Cmd/Ctrl+Z undo、Shift+Cmd/Ctrl+Z redo、方向鍵微調選取點（§4.3#4,5,6,7,10）。
// 先檢查 document.activeElement 非 input/textarea，避免攔截表單輸入。
import { useEffect } from 'react'
import { useProjectStore, undo, redo } from '../../store/projectStore'
import { useUiStore } from '../../store/uiStore'
import { assignZone } from '../../domain/zoneAssign'
import type { useDrawZone } from './useDrawZone'
import type { useDrawLine } from './useDrawLine'

function isInputFocused(): boolean {
  const el = document.activeElement
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')
}

export function useCanvasKeyboard(params: {
  drawZone: ReturnType<typeof useDrawZone>
  drawLine?: ReturnType<typeof useDrawLine>
  calibrate?: { isDrawing: boolean; cancel: () => void }
}) {
  const { drawZone, drawLine, calibrate } = params
  const points = useProjectStore((s) => s.project.points)
  const zones = useProjectStore((s) => s.project.zones)
  const movePoints = useProjectStore((s) => s.movePoints)
  const removeElements = useProjectStore((s) => s.removeElements)
  const selection = useUiStore((s) => s.selection)
  const clearSelection = useUiStore((s) => s.clearSelection)
  const setTool = useUiStore((s) => s.setTool)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // #4 Undo / Redo
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (isInputFocused()) return
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
        return
      }

      // #6 繪製中 Enter = 結束繪製（分區或線燈）
      if (e.key === 'Enter' && (drawZone.isDrawing || drawLine?.isDrawing)) {
        e.preventDefault()
        if (drawZone.isDrawing) drawZone.finish()
        else drawLine?.finish()
        return
      }

      // #5/#6 Delete/Backspace：繪製中 = 退頂點；否則刪選取
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (drawZone.isDrawing) {
          e.preventDefault()
          drawZone.retreatVertex()
          return
        }
        if (drawLine?.isDrawing) {
          e.preventDefault()
          drawLine.retreatVertex()
          return
        }
        if (isInputFocused()) return
        if (selection.size === 0) return
        e.preventDefault()
        removeElements(Array.from(selection))
        clearSelection()
        return
      }

      // #7 Esc 語意鏈：繪製中→取消；有選取→清空；否則→回 select
      if (e.key === 'Escape') {
        if (drawZone.isDrawing) {
          drawZone.cancel()
          return
        }
        if (drawLine?.isDrawing) {
          drawLine.cancel()
          return
        }
        if (calibrate?.isDrawing) {
          calibrate.cancel()
          return
        }
        if (selection.size > 0) {
          clearSelection()
          return
        }
        setTool('select')
        return
      }

      // #10 方向鍵微調選取點：1 底圖px，Shift+方向鍵 10px（也走 movePoints、歸區重判）
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (isInputFocused()) return
        if (selection.size === 0) return
        const selectedPoints = points.filter((p) => selection.has(p.id))
        if (selectedPoints.length === 0) return
        e.preventDefault()
        const step = e.shiftKey ? 10 : 1
        let dx = 0
        let dy = 0
        if (e.key === 'ArrowUp') dy = -step
        else if (e.key === 'ArrowDown') dy = step
        else if (e.key === 'ArrowLeft') dx = -step
        else dx = step
        const moves = selectedPoints.map((p) => {
          const nx = p.x + dx
          const ny = p.y + dy
          const zoneId = p.zoneIdLocked ? p.zoneId : assignZone({ x: nx, y: ny }, p.planId, zones)
          return { id: p.id, x: nx, y: ny, zoneId }
        })
        movePoints(moves)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawZone, drawLine, points, zones, movePoints, removeElements, selection, clearSelection, setTool])
}
