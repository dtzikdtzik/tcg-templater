import type { Asset } from '../library/types'
import { copyDesign, createDesign, PRESETS } from './presets'
import type { AssetDesign } from './types'

type Props = {
  designs: AssetDesign[]
  openId: string | null
  assetsById: Map<string, Asset>
  onOpen: (id: string) => void
  onAdd: (design: AssetDesign) => void
  onDelete: (design: AssetDesign) => void
}

// The left panel's "designs" tab: start a new design, or pick one to edit.
export function DesignsList({ designs, openId, assetsById, onOpen, onAdd, onDelete }: Props) {
  // A design's thumbnail is its saved picture, if it has one.
  const pictures = new Map([...assetsById.values()].filter((a) => a.designId).map((a) => [a.designId, a.src]))

  return (
    <div className="designs">
      <h3>New design</h3>
      <div className="preset-buttons">
        {PRESETS.map((preset) => (
          <button key={preset.label} type="button" onClick={() => onAdd(createDesign(preset, designs))}>
            + {preset.label}
          </button>
        ))}
      </div>

      <h3>My designs</h3>
      {designs.length === 0 && <p className="hint">Nothing here yet. Start one with a button above.</p>}
      <ul className="design-list">
        {designs.map((design) => (
          <li key={design.id} className={design.id === openId ? 'selected' : undefined}>
            <button type="button" className="design-name" onClick={() => onOpen(design.id)}>
              <span className="design-thumb">
                {pictures.has(design.id) && <img src={pictures.get(design.id)} alt="" />}
              </span>
              <span className="layer-label">{design.name}</span>
              {design.unsaved && <span className="badge" title="Has changes not saved to the library">unsaved</span>}
            </button>
            <span className="layer-actions">
              <button type="button" title="Make a copy" onClick={() => onAdd(copyDesign(design))}>⧉</button>
              <button type="button" title="Delete" className="danger" onClick={() => onDelete(design)}>✕</button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
