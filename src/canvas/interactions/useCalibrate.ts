// calibrate 工具（§4.3#14）：點第一點 → 跟隨預覽線 → 點第二點 → 呼叫 onComplete(p1, p2)。
// 呼叫端（CanvasStage）負責在 onComplete 時開啟 CalibrateDialog 輸入實長；
// Esc 取消比照 useDrawZone 模式，由呼叫端的鍵盤 handler 呼叫本 hook 回傳的 cancel()。
// 零依賴 CanvasStage 內部實作：本檔不 import CanvasStage/OverlayLayer，只吃/吐 world 座標。
import { useState } from 'react'
import type { PointerEvent as RPointerEvent } from 'react'
import type { XY } from '../../domain/types'

export interface CalibrateMagnifierState {
  worldPos: XY
  screenPos: XY
}

export function useCalibrate(onComplete: (p1: XY, p2: XY) => void) {
  const [p1, setP1] = useState<XY | null>(null)
  const [previewPoint, setPreviewPoint] = useState<XY | null>(null)
  const [magnifier, setMagnifier] = useState<CalibrateMagnifierState | null>(null)

  const isDrawing = p1 !== null

  function onPointerDown(e: RPointerEvent<SVGSVGElement>, worldPos: XY) {
    if (e.button !== 0) return
    if (!p1) {
      setP1(worldPos)
      return
    }
    // 第二點完成：重置內部狀態，交由呼叫端開啟 CalibrateDialog。
    const finalP1 = p1
    setP1(null)
    setPreviewPoint(null)
    onComplete(finalP1, worldPos)
  }

  /** screenPos：供放大鏡定位參考（如以 HTML 疊層呈現時使用），世界座標則由 CalibrateMagnifier 直接吃 worldPos。 */
  function onPointerMove(worldPos: XY, screenPos: XY) {
    setMagnifier({ worldPos, screenPos })
    if (p1) setPreviewPoint(worldPos)
  }

  function cancel() {
    setP1(null)
    setPreviewPoint(null)
    setMagnifier(null)
  }

  return { isDrawing, p1, previewPoint, magnifier, onPointerDown, onPointerMove, cancel }
}
