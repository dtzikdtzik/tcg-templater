import { useState } from 'react'
import { isImageFile } from '../library/storage'
import type { Asset, AssetCategory } from '../library/types'
import { groupAssets } from '../library/builtins'
import { FoldHeading, GroupedAssetGrid } from './AssetGrid'
import { useCollapsed } from './useCollapsed'

type Props = {
  assets: Asset[]
  onAdd: (asset: Asset) => void
  onImport: (files: File[]) => void
  onPickFiles: () => void
  onRename: (asset: Asset) => void
  onDelete: (asset: Asset) => void
  onEditDesign: (asset: Asset) => void
  onSetCode: (asset: Asset) => void
  onCredit: (asset: Asset) => void
  onShowCredits: () => void
}

const SECTIONS: { category: AssetCategory; title: string }[] = [
  { category: 'uploads', title: 'My uploads' },
  { category: 'icons', title: 'Icons' },
  { category: 'frames', title: 'Frames and backgrounds' },
  { category: 'art', title: 'Sample art' },
]

// The asset library: search, upload, and click or drag a picture onto the card.
export function AssetsPanel(props: Props) {
  const { assets, onAdd, onImport, onPickFiles, onRename, onDelete, onEditDesign, onSetCode, onCredit, onShowCredits } = props
  const [search, setSearch] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const query = search.trim().toLowerCase()
  const matching = assets.filter((a) => a.name.toLowerCase().includes(query) || a.code?.toLowerCase() === query)
  const collapsed = useCollapsed()
  // While searching, show every match instead of hiding some in folded sections.
  const searching = query !== ''

  // Every foldable heading currently shown: each section, and its style groups.
  const allKeys = SECTIONS.flatMap(({ category }) => {
    const inSection = matching.filter((a) => a.category === category)
    if (inSection.length === 0) return []
    const groups = groupAssets(inSection).filter(([name]) => name !== '')
    return [category, ...(groups.length > 1 ? groups.map(([name]) => `${category}/${name}`) : [])]
  })
  const anyOpen = allKeys.some((k) => !collapsed.isCollapsed(k))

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
        <button type="button" onClick={onShowCredits} title="Who made your pictures, and their licences">©</button>
      </div>
      <p className="hint">
        Click to add to the card, or drag it there. Drop image files here to upload. Make your own in the Asset
        designer tab. Use © on a picture to note who made it and its licence.
      </p>
      {!searching && allKeys.length > 0 && (
        <button type="button" className="fold-all" onClick={() => collapsed.setAll(allKeys, anyOpen)}>
          {anyOpen ? 'Collapse all' : 'Expand all'}
        </button>
      )}

      {SECTIONS.map(({ category, title }) => {
        const inSection = matching.filter((a) => a.category === category)
        if (inSection.length === 0) return null
        const open = searching || !collapsed.isCollapsed(category)
        return (
          <section key={category}>
            <FoldHeading level="h3" title={title} count={inSection.length} open={open}
              onToggle={() => collapsed.toggle(category)} />
            {open && (
              <GroupedAssetGrid assets={inSection} onPick={onAdd} onRename={onRename} onDelete={onDelete}
                onEditDesign={onEditDesign} onSetCode={onSetCode} onCredit={onCredit}
                collapse={{ prefix: category, state: collapsed, forceOpen: searching }} />
            )}
          </section>
        )
      })}
      {matching.length === 0 && <p className="hint">Nothing matches “{search}”.</p>}
    </div>
  )
}
