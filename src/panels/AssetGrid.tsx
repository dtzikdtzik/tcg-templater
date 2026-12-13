import { GROUP_ORDER } from '../library/builtins'
import type { Asset } from '../library/types'

type Props = {
  assets: Asset[]
  selectedId?: string
  onPick: (asset: Asset) => void
  // When given, uploads show small rename (✎) and delete (✕) buttons.
  onDelete?: (asset: Asset) => void
  onRename?: (asset: Asset) => void
  // When given, pictures made in the asset designer show an edit (🎨) button.
  onEditDesign?: (asset: Asset) => void
  // When given, uploads show a short code (#) button, for writing them into text.
  onSetCode?: (asset: Asset) => void
}

// The MIME type we use to say "this drag is carrying an asset id".
export const ASSET_DRAG_TYPE = 'application/x-tcg-asset'

// A grid of picture thumbnails. Tiles can be clicked, or dragged onto the card.
export function AssetGrid({ assets, selectedId, onPick, onDelete, onRename, onEditDesign, onSetCode }: Props) {
  const editable = (asset: Asset) => !asset.builtIn && onDelete && onRename
  return (
    <ul className="asset-grid">
      {assets.map((asset) => (
        <li key={asset.id} className={asset.id === selectedId ? 'selected' : undefined}>
          <button
            type="button"
            className="asset-tile"
            title={asset.code ? `${asset.name} (write {${asset.code}} in text)` : asset.name}
            draggable
            onDragStart={(e) => e.dataTransfer.setData(ASSET_DRAG_TYPE, asset.id)}
            onClick={() => onPick(asset)}
          >
            <img src={asset.src} alt="" draggable={false} />
            <span>{asset.name}{asset.code && <small className="asset-code"> {`{${asset.code}}`}</small>}</span>
          </button>
          {editable(asset) && (
            <span className="asset-actions">
              {asset.designId && onEditDesign && (
                <button type="button" title="Edit in the asset designer" onClick={() => onEditDesign(asset)}>🎨</button>
              )}
              {onSetCode && (
                <button type="button" title="Short code for text, like {R}" onClick={() => onSetCode(asset)}>#</button>
              )}
              <button type="button" title="Rename" onClick={() => onRename!(asset)}>✎</button>
              <button type="button" title="Delete" className="danger" onClick={() => onDelete!(asset)}>✕</button>
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

// The same grid, split under small headings by art style ("Basic",
// "Gilded Arcana", ...). Pictures without a group (your uploads) come first,
// with no heading. With only one group there are no headings at all.
export function GroupedAssetGrid(props: Props) {
  const groups = new Map<string, Asset[]>()
  for (const asset of props.assets) {
    const name = asset.group ?? ''
    groups.set(name, [...(groups.get(name) ?? []), asset])
  }
  const order = (name: string) => (name === '' ? -1 : GROUP_ORDER.indexOf(name) + 1 || GROUP_ORDER.length + 1)
  const sorted = [...groups].sort(([a], [b]) => order(a) - order(b))
  if (sorted.length < 2) return <AssetGrid {...props} />
  return (
    <>
      {sorted.map(([name, assets]) => (
        <div key={name} className="asset-group">
          {name && <h4>{name}</h4>}
          <AssetGrid {...props} assets={assets} />
        </div>
      ))}
    </>
  )
}
