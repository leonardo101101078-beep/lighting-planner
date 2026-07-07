// 底圖降採樣 — 設計書 §3.2：長邊 >2400px 等比縮到 2400、重編碼 JPEG q=0.82。
// 禁止自動裁切、禁止改變長寬比（AI 匯入的百分比座標依賴這點）。

const MAX_LONG_EDGE = 2400
const JPEG_QUALITY = 0.82

export interface DownsampleResult {
  dataUrl: string
  naturalW: number
  naturalH: number
}

/**
 * 將圖片檔（File 或 Blob，含 PdfPagePicker 渲染出的頁面 PNG blob）降採樣為
 * 長邊 ≤2400px 的 JPEG dataURL。回傳的 naturalW/H 是降採樣後尺寸——
 * 此後它就是該樓層原始像素座標系（設計書座標鐵律）。
 */
export async function downsampleImage(fileOrBlob: File | Blob): Promise<DownsampleResult> {
  let sourceW: number
  let sourceH: number
  let drawSource: CanvasImageSource
  let bitmap: ImageBitmap | null = null
  let objectUrl: string | null = null

  if (typeof createImageBitmap === 'function') {
    bitmap = await createImageBitmap(fileOrBlob)
    sourceW = bitmap.width
    sourceH = bitmap.height
    drawSource = bitmap
  } else {
    objectUrl = URL.createObjectURL(fileOrBlob)
    const img = new Image()
    img.src = objectUrl
    await img.decode()
    sourceW = img.naturalWidth
    sourceH = img.naturalHeight
    drawSource = img
  }

  let outW = sourceW
  let outH = sourceH
  const longEdge = Math.max(outW, outH)
  if (longEdge > MAX_LONG_EDGE) {
    const scale = MAX_LONG_EDGE / longEdge
    outW = Math.round(outW * scale)
    outH = Math.round(outH * scale)
  }

  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('無法建立畫布 context（圖片降採樣失敗）')
  ctx.drawImage(drawSource, 0, 0, outW, outH)

  bitmap?.close()
  if (objectUrl) URL.revokeObjectURL(objectUrl)

  const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
  return { dataUrl, naturalW: outW, naturalH: outH }
}
