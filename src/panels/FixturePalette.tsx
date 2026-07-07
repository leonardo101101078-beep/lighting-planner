// 左欄：燈具分頁選單。點擊款式 = 設為放置款並切換工具至 place-point（§4.3#8 放置黏性）。
import { useState } from 'react'
import type { FixtureType } from '../domain/types'
import { useProjectStore } from '../store/projectStore'
import { useUiStore } from '../store/uiStore'
import { LibraryManager } from './LibraryManager'

const TABS: { shape: FixtureType['shape']; label: string }[] = [
  { shape: 'point', label: '點狀' },
  { shape: 'line', label: '線狀' },
  { shape: 'square', label: '方形' },
]

function fixtureMeta(f: FixtureType): string {
  return f.holeMm != null ? `${f.holeMm}mm/${f.watt}w` : `${f.watt}w`
}

export function FixturePalette() {
  const [activeShape, setActiveShape] = useState<FixtureType['shape']>('point')
  const [managerOpen, setManagerOpen] = useState(false)

  const fixtureLibrary = useProjectStore((s) => s.project.fixtureLibrary)
  const activeFixtureTypeId = useUiStore((s) => s.activeFixtureTypeId)
  const setActiveFixtureType = useUiStore((s) => s.setActiveFixtureType)
  const setTool = useUiStore((s) => s.setTool)

  const list = fixtureLibrary.filter((f) => f.shape === activeShape)

  // 線狀款切換到 draw-line 工具，其餘（點狀/方形）沿用 place-point（§4.3#8 放置黏性）。
  function handlePick(f: FixtureType) {
    setActiveFixtureType(f.id)
    setTool(f.shape === 'line' ? 'draw-line' : 'place-point')
  }

  return (
    <div className="fixture-palette">
      <div className="fixture-palette__tabs">
        {TABS.map((t) => (
          <button
            key={t.shape}
            type="button"
            className={
              'fixture-palette__tab' + (activeShape === t.shape ? ' fixture-palette__tab--active' : '')
            }
            onClick={() => setActiveShape(t.shape)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="fixture-palette__list">
        {list.length === 0 && <div className="fixture-palette__empty">此分類尚無燈具</div>}
        {list.map((f) => (
          <button
            key={f.id}
            type="button"
            className={
              'fixture-palette__item' + (activeFixtureTypeId === f.id ? ' fixture-palette__item--active' : '')
            }
            onClick={() => handlePick(f)}
          >
            <span className="fixture-palette__dot" style={{ background: f.dotColor }} />
            <span className="fixture-palette__info">
              <div className="fixture-palette__title">
                {f.series} {f.styleName}
              </div>
              <div className="fixture-palette__meta">{fixtureMeta(f)}</div>
            </span>
          </button>
        ))}
      </div>

      <div className="fixture-palette__footer">
        <button type="button" className="btn btn-block" onClick={() => setManagerOpen(true)}>
          管理燈具庫
        </button>
      </div>

      <LibraryManager open={managerOpen} onClose={() => setManagerOpen(false)} />
    </div>
  )
}
