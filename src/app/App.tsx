// 單頁編輯器組裝（設計書 §5 佈局）。僅支援桌面瀏覽器。
import { useEffect, useState } from 'react'
import './theme.css'
import { TopBar } from '../panels/TopBar'
import { FixturePalette } from '../panels/FixturePalette'
import { CanvasStage } from '../canvas/CanvasStage'
import { PropertyPanel } from '../panels/PropertyPanel'
import { ZoneStatsPanel } from '../panels/ZoneStatsPanel'
import { CircuitPanel } from '../panels/CircuitPanel'
import { BottomBar } from '../panels/BottomBar'
import { useUiStore } from '../store/uiStore'
import { initPersistence } from '../store/persistence'

/** 行動裝置提示頁（§1：僅支援桌面滑鼠） */
function isMobileLike(): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || !window.matchMedia('(pointer: fine)').matches
}

function Toast() {
  const toast = useUiStore((s) => s.toast)
  if (!toast) return null
  return (
    <div className={`toast ${toast.kind === 'error' ? 'toast-error' : toast.kind === 'warn' ? 'toast-warn' : ''}`}>
      {toast.text}
    </div>
  )
}

export default function App() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    initPersistence().then(() => { if (!cancelled) setReady(true) })
    return () => { cancelled = true }
  }, [])

  if (isMobileLike()) {
    return (
      <div className="mobile-block">
        <h1>燈光點位規劃工具</h1>
        <p>本工具僅支援桌面瀏覽器（Chrome / Edge 優先），請改用電腦開啟。</p>
      </div>
    )
  }

  if (!ready) return <div className="app-loading">載入專案中…</div>

  return (
    <div className="app-grid">
      <TopBar />
      <FixturePalette />
      <CanvasStage />
      {/* 右欄（§5）：屬性 → 區統計(流明) → 迴路清單(功率) 疊放 */}
      <div className="right-col">
        <PropertyPanel />
        <ZoneStatsPanel />
        <CircuitPanel />
      </div>
      <BottomBar />
      <Toast />
    </div>
  )
}
