import { useContext, useEffect, useRef, useState } from 'react'
import { AssetsContext } from '../library/AssetsContext'
import type { Asset, AssetCategory } from '../library/types'
import { iconToken } from '../render/icons'
import { GroupedAssetGrid } from './AssetGrid'

type Props = {
  // Called with what to type, like "{Flame}".
  onInsert: (token: string) => void
  disabled?: boolean
}

const SECTIONS: { category: AssetCategory; title: string }[] = [
  { category: 'icons', title: 'Icons' },
  { category: 'uploads', title: 'My uploads' },
  { category: 'frames', title: 'Frames and backgrounds' },
]

// A button that opens a small window of library pictures. Clicking one writes
// its {name} into the text, so it shows up as an icon in the line.
export function IconPicker({ onInsert, disabled }: Props) {
  const assetsById = useContext(AssetsContext)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const box = useRef<HTMLDivElement>(null)

  // Close when clicking anywhere outside the picker, or pressing Esc.
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  const query = search.trim().toLowerCase()
  const matching = [...assetsById.values()].filter(
    (a) => a.name.toLowerCase().includes(query) || a.code?.toLowerCase() === query,
  )

  function pick(asset: Asset) {
    onInsert(iconToken(asset, assetsById))
    setOpen(false)
  }

  return (
    <div className="icon-picker" ref={box}>
      <button type="button" onClick={() => setOpen(!open)} disabled={disabled} aria-expanded={open}
        title="Write a picture from the asset library into the text">
        ◆ Insert icon
      </button>
      {open && (
        <div className="icon-picker-popup" role="dialog" aria-label="Pick an icon">
          <input type="search" placeholder="Search assets" value={search} autoFocus
            onChange={(e) => setSearch(e.target.value)} />
          {SECTIONS.map(({ category, title }) => {
            const inSection = matching.filter((a) => a.category === category)
            if (inSection.length === 0) return null
            return (
              <section key={category}>
                <h3>{title}</h3>
                <GroupedAssetGrid assets={inSection} onPick={pick} />
              </section>
            )
          })}
          {matching.length === 0 && <p className="hint">Nothing matches “{search}”.</p>}
        </div>
      )}
    </div>
  )
}
