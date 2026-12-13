import { useState } from 'react'
import { isImageFile } from '../library/storage'
import type { Asset, AssetCategory } from '../library/types'
import { GroupedAssetGrid } from './AssetGrid'

type Props = {
  assets: Asset[]
  onAdd: (asset: Asset) => void
  onImport: (files: File[]) => void
  onPickFiles: () => void
  onRename: (asset: Asset) => void
  onDelete: (asset: Asset) => void
  onEditDesign: (asset: Asset) => void
  onSetCode: (asset: Asset) => void
}

const SECTIONS: { category: AssetCategory; title: string }[] = [
  { category: 'uploads', title: 'My uploads' },
  { category: 'icons', title: 'Icons' },
  { category: 'frames', title: 'Frames and backgrounds' },
  { category: 'art', title: 'Sample art' },
]

// The asset library: search, upload, and click or drag a picture onto the card.
export function AssetsPanel(props: Props) {
  const { assets, onAdd, onImport, onPickFiles, onRename, onDelete, onEditDesign, onSetCode } = props
  const [search, setSearch] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const query = search.trim().toLowerCase()
  const matching = assets.filter((a) => a.name.toLowerCase().includes(query) || a.code?.toLowerCase() === query)

  return (
    <div
      className={dragOver ? 'assets drop-target' : 'assets'}
      onDragOver={(e) => {
        // Only react to files coming from outside the browser.
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        onImport([...e.dataTransfer.files].filter(isImageFile))
      }}
    >
      <div className="assets-header">
        <input type="search" placeholder="Search assets" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button type="button" onClick={onPickFiles}>Upload…</button>
      </div>
      <p className="hint">
        Click to add to the card, or drag it there. Drop image files here to upload. Make your own in the Asset
        designer tab.
      </p>

      {SECTIONS.map(({ category, title }) => {
        const inSection = matching.filter((a) => a.category === category)
        if (inSection.length === 0) return null
        return (
          <section key={category}>
            <h3>{title}</h3>
            <GroupedAssetGrid assets={inSection} onPick={onAdd} onRename={onRename} onDelete={onDelete}
              onEditDesign={onEditDesign} onSetCode={onSetCode} />
          </section>
        )
      })}
      {matching.length === 0 && <p className="hint">Nothing matches “{search}”.</p>}
    </div>
  )
}
