import { groupAssets } from '../library/builtins'
import { licenseOf } from '../library/licenses'
import type { Asset } from '../library/types'
import type { Collapsed } from './useCollapsed'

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
  // When given, uploads show a © button for who made it and its licence.
  onCredit?: (asset: Asset) => void
}

// The MIME type we use to say "this drag is carrying an asset id".
export const ASSET_DRAG_TYPE = 'application/x-tcg-asset'

// A grid of picture thumbnails. Tiles can be clicked, or dragged onto the card.
export function AssetGrid({ assets, selectedId, onPick, onDelete, onRename, onEditDesign, onSetCode, onCredit }: Props) {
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
              {onCredit && (
                <button type="button" title={creditTitle(asset)}
                  className={asset.credit?.license ? undefined : 'needs-credit'} onClick={() => onCredit(asset)}>©</button>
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

function creditTitle(asset: Asset) {
  const license = asset.credit?.license
  return license ? `Credit and licence (${licenseOf(license).label})` : 'Credit and licence: not filled in yet'
}

// A heading that folds its contents away when clicked, with a ▸/▾ marker
// and a count of the pictures inside.
export function FoldHeading({ level, title, count, open, onToggle }: {
  level: 'h3' | 'h4'
  title: string
  count: number
  open: boolean
  onToggle: () => void
}) {
  const Tag = level
  return (
    <Tag className="fold-heading">
      <button type="button" aria-expanded={open} onClick={onToggle}>
        <span className="fold-marker" aria-hidden="true">{open ? '▾' : '▸'}</span>
        {title}
        <span className="fold-count">{count}</span>
      </button>
    </Tag>
  )
}

type GroupedProps = Props & {
  // When given, style headings can be folded shut. Keys are `${prefix}/${group}`.
  // With forceOpen (e.g. while searching) everything is shown regardless.
  collapse?: { prefix: string; state: Collapsed; forceOpen?: boolean }
}

// The same grid, split under small headings by art style ("Basic",
// "Gilded Arcana", ...). Pictures without a group (your uploads) come first,
// with no heading. With only one group there are no headings at all.
export function GroupedAssetGrid({ collapse, ...props }: GroupedProps) {
  const sorted = groupAssets(props.assets)
  if (sorted.length < 2) return <AssetGrid {...props} />
  return (
    <>
      {sorted.map(([name, assets]) => {
        if (!name || !collapse) {
          return (
            <div key={name} className="asset-group">
              {name && <h4>{name}</h4>}
              <AssetGrid {...props} assets={assets} />
            </div>
          )
        }
        const key = `${collapse.prefix}/${name}`
        const open = collapse.forceOpen || !collapse.state.isCollapsed(key)
        return (
          <div key={name} className="asset-group">
            <FoldHeading level="h4" title={name} count={assets.length} open={open}
              onToggle={() => collapse.state.toggle(key)} />
            {open && <AssetGrid {...props} assets={assets} />}
          </div>
        )
      })}
    </>
  )
}
