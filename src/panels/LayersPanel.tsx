import type { CardElement } from '../editor/types'

type Props = {
  elements: CardElement[]
  selectedId: string | null
  onSelect: (id: string) => void
  onToggle: (id: string, key: 'hidden' | 'locked') => void
  onMove: (id: string, direction: 'up' | 'down') => void
}

const ICONS = { rect: '▭', ellipse: '◯', polygon: '⬠', path: '✎', text: 'T', image: '🖼' }

// Lists every element, topmost first (the reverse of drawing order),
// the way Canva, Figma and Photoshop show layers.
export function LayersPanel({ elements, selectedId, onSelect, onToggle, onMove }: Props) {
  const topFirst = [...elements].reverse()

  if (topFirst.length === 0) {
    return <p className="hint">No elements yet. Add one from the toolbar.</p>
  }

  return (
    <ul className="layers">
      {topFirst.map((el, index) => (
        <li key={el.id} className={el.id === selectedId ? 'selected' : undefined}>
          <button type="button" className="layer-name" onClick={() => onSelect(el.id)}>
            <span className="layer-icon">{ICONS[el.type]}</span>
            <span className={el.hidden ? 'layer-label muted' : 'layer-label'}>{el.name}</span>
            {el.field && <span className="badge" title={`Field: ${el.field.name}`}>field</span>}
          </button>
          <span className="layer-actions">
            <button type="button" title="Move up" disabled={index === 0} onClick={() => onMove(el.id, 'up')}>
              ↑
            </button>
            <button type="button" title="Move down" disabled={index === topFirst.length - 1}
              onClick={() => onMove(el.id, 'down')}>
              ↓
            </button>
            <button type="button" title={el.hidden ? 'Show' : 'Hide'} aria-pressed={el.hidden}
              onClick={() => onToggle(el.id, 'hidden')}>
              {el.hidden ? '◌' : '●'}
            </button>
            <button type="button" title={el.locked ? 'Unlock' : 'Lock'} aria-pressed={el.locked}
              onClick={() => onToggle(el.id, 'locked')}>
              {el.locked ? '🔒' : '🔓'}
            </button>
          </span>
        </li>
      ))}
    </ul>
  )
}
