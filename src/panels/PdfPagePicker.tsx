// PDF 選頁對話框 — 設計書 §3.3：pdfjs-dist 動態載入，渲染各頁縮圖讓人選，
// 選定頁以足夠 scale render 成 canvas（長邊約 2400），再走同樣的降採樣輸出（JPEG q=0.82）。
import { useEffect, useState } from 'react'
import { useUiStore } from '../store/uiStore'
import { downsampleImage } from '../shared/image'

const THUMB_WIDTH = 200
const RENDER_LONG_EDGE = 2400

export interface PdfPagePickResult {
  dataUrl: string
  naturalW: number
  naturalH: number
  pageLabel: string
}

interface Props {
  file: File
  onPick(result: PdfPagePickResult): void
  onClose(): void
}

interface ThumbInfo {
  pageNumber: number
  thumbDataUrl: string
}

/** pdfjs-dist worker 只設定一次即可重複使用。 */
let workerConfigured = false

export function PdfPagePicker({ file, onPick, onClose }: Props) {
  const showToast = useUiStore((s) => s.showToast)
  const [thumbs, setThumbs] = useState<ThumbInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pickingPage, setPickingPage] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false

    async function run() {
      try {
        const pdfjs = await import('pdfjs-dist')
        if (!workerConfigured) {
          pdfjs.GlobalWorkerOptions.workerSrc = new URL(
            'pdfjs-dist/build/pdf.worker.min.mjs',
            import.meta.url,
          ).toString()
          workerConfigured = true
        }

        const buf = await file.arrayBuffer()
        const doc = await pdfjs.getDocument({ data: buf }).promise
        if (cancelled) return

        const results: ThumbInfo[] = []
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
          const page = await doc.getPage(pageNumber)
          const baseViewport = page.getViewport({ scale: 1 })
          const scale = THUMB_WIDTH / baseViewport.width
          const viewport = page.getViewport({ scale })
          const canvas = document.createElement('canvas')
          canvas.width = Math.round(viewport.width)
          canvas.height = Math.round(viewport.height)
          const ctx = canvas.getContext('2d')
          if (!ctx) continue
          await page.render({ canvasContext: ctx, canvas, viewport }).promise
          if (cancelled) return
          results.push({ pageNumber, thumbDataUrl: canvas.toDataURL('image/png') })
        }

        if (!cancelled) {
          setThumbs(results)
          setLoading(false)
        }
      } catch {
        if (!cancelled) {
          setError('PDF 讀取失敗，請確認檔案未損毀')
          setLoading(false)
        }
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [file])

  async function handlePick(pageNumber: number) {
    setPickingPage(pageNumber)
    try {
      const pdfjs = await import('pdfjs-dist')
      const buf = await file.arrayBuffer()
      const doc = await pdfjs.getDocument({ data: buf }).promise
      const page = await doc.getPage(pageNumber)
      const baseViewport = page.getViewport({ scale: 1 })
      const scale = RENDER_LONG_EDGE / Math.max(baseViewport.width, baseViewport.height)
      const viewport = page.getViewport({ scale })

      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('無法建立畫布')
      await page.render({ canvasContext: ctx, canvas, viewport }).promise

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('頁面轉檔失敗')

      const { dataUrl, naturalW, naturalH } = await downsampleImage(blob)
      onPick({ dataUrl, naturalW, naturalH, pageLabel: `第 ${pageNumber} 頁` })
    } catch {
      showToast('error', 'PDF 頁面轉換失敗')
    } finally {
      setPickingPage(null)
    }
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div className="dialog" style={{ width: 720 }} onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <span className="dialog-title">選擇 PDF 頁面（{file.name}）</span>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            關閉
          </button>
        </div>

        {loading && <p style={{ color: 'var(--text-dim)', fontSize: 12 }}>讀取中…</p>}
        {error && <p style={{ color: 'var(--danger)', fontSize: 12 }}>{error}</p>}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
            gap: 10,
          }}
        >
          {thumbs.map((t) => (
            <button
              key={t.pageNumber}
              type="button"
              className="btn"
              disabled={pickingPage !== null}
              onClick={() => handlePick(t.pageNumber)}
              style={{
                padding: 6,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                alignItems: 'center',
              }}
            >
              <img
                src={t.thumbDataUrl}
                alt={`第 ${t.pageNumber} 頁`}
                style={{ width: '100%', border: '1px solid var(--border)' }}
              />
              <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>
                第 {t.pageNumber} 頁{pickingPage === t.pageNumber ? '（處理中…）' : ''}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
