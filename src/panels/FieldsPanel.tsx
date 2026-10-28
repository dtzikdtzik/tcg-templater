import { useAsset } from '../library/AssetsContext'
import type { CardElement, ImageElement } from '../editor/types'

type Props = {
  elements: CardElement[]
  selectedId: string | null
  onSelect: (id: string) => void
  onChangeText: (id: string, text: string) => void
}

// Lists the template's fields: the parts that will change from card to card.
// The values shown here are the template's sample values, used for the preview.
export function FieldsPanel({ elements, selectedId, onSelect, onChangeText }: Props) {
  const fields = elements.filter((el) => el.field)

  if (fields.length === 0) {
    return (
      <p className="hint">
        No fields yet. Select a text or image element, and tick “Changes per card” in its properties to make it a
        field, like “Casting Cost” or “Art”.
      </p>
    )
  }

  return (
    <>
      <p className="hint">Each field gets its own value on every card (see Cards). Values here are samples for designing.</p>
      <ul className="fields">
        {fields.map((el) => (
          <li key={el.id} className={el.id === selectedId ? 'selected' : undefined}>
            <button type="button" className="field-name" onClick={() => onSelect(el.id)}>
              {el.field!.name}
              <span className="badge">{el.field!.kind}</span>
            </button>
            {el.type === 'text' && el.field!.kind === 'text' && (
              <textarea rows={el.text.length > 30 ? 3 : 1} value={el.text}
                onFocus={() => onSelect(el.id)} onChange={(e) => onChangeText(el.id, e.target.value)} />
            )}
            {el.type === 'text' && el.field!.kind === 'number' && (
              <input type="number" value={el.text}
                onFocus={() => onSelect(el.id)} onChange={(e) => onChangeText(el.id, e.target.value)} />
            )}
            {el.type === 'image' && <ImageValue el={el} onSelect={() => onSelect(el.id)} />}
          </li>
        ))}
      </ul>
    </>
  )
}

function ImageValue({ el, onSelect }: { el: ImageElement; onSelect: () => void }) {
  const asset = useAsset(el.assetId)
  return (
    <button type="button" className="field-image" onClick={onSelect}>
      {asset && <img src={asset.src} alt="" />}
      <span>{asset ? asset.name : 'No picture yet. Choose one →'}</span>
    </button>
  )
}
