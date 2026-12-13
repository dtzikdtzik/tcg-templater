import type { CardElement, FieldKind, Template, TextElement } from '../editor/types'
import type { Asset } from '../library/types'
import { AssetGrid } from './AssetGrid'
import { CheckField, ColorField, NumberField, SelectField, TextField } from './fields'

const FONTS = ['Georgia', 'Times New Roman', 'Arial', 'Verdana', 'Trebuchet MS', 'Courier New', 'Impact'] as const
const ALIGNS = ['left', 'center', 'right'] as const
const TEXT_FIELD_KINDS = ['text', 'number'] as const
const FITS = ['contain', 'cover', 'stretch'] as const

type Props = {
  template: Template
  selected: CardElement | undefined
  onTemplateChange: (patch: Partial<Template>, key: string) => void
  onElementChange: (patch: Partial<CardElement>, key: string) => void
  assets: Asset[]
  onUploadImage: () => void
  // The asset designer has no cards, so it hides the "Field" settings.
  showFields?: boolean
}

// Shows editable settings for the selected element, or for the template
// itself when nothing is selected.
export function PropertiesPanel(props: Props) {
  const { template, selected, onTemplateChange, onElementChange, assets, onUploadImage, showFields = true } = props
  if (!selected) {
    return (
      <>
        <h2>Template</h2>
        <TextField label="Name" value={template.name} onChange={(name) => onTemplateChange({ name }, 'name')} />
        <ColorField
          label="Background"
          value={template.background}
          onChange={(background) => onTemplateChange({ background }, 'background')}
        />
        <p className="hint">Select an element on the card or in Layers to edit it.</p>
      </>
    )
  }

  const el = selected
  // `set` makes a change function for one property. The property name doubles
  // as the undo "merge key", so typing a word becomes a single undo step.
  const set = <K extends keyof CardElement>(key: K) => (value: CardElement[K]) =>
    onElementChange({ [key]: value } as Partial<CardElement>, key)

  return (
    <>
      <h2>{el.type}</h2>
      <TextField label="Name" value={el.name} onChange={set('name')} />

      <div className="field-grid">
        <NumberField label="X" value={el.x} onChange={set('x')} unit="mm" />
        <NumberField label="Y" value={el.y} onChange={set('y')} unit="mm" />
        <NumberField label="Width" value={el.width} onChange={set('width')} min={1} unit="mm" />
        <NumberField label="Height" value={el.height} onChange={set('height')} min={1} unit="mm" />
        <NumberField label="Rotation" value={el.rotation} onChange={set('rotation')} step={1} unit="°" />
      </div>

      {el.type === 'polygon' && (
        <>
          <h3>Shape</h3>
          <div className="field-grid">
            <NumberField label={el.star ? 'Points' : 'Corners'} value={el.sides} step={1} min={3}
              onChange={(sides) => onElementChange({ sides: Math.round(sides) }, 'sides')} />
            {el.star && (
              <NumberField label="Inner size" value={el.innerRatio} step={0.05} min={0.1}
                onChange={(innerRatio) => onElementChange({ innerRatio: Math.min(0.95, innerRatio) }, 'innerRatio')} />
            )}
          </div>
          <CheckField label="Star" value={el.star} onChange={(star) => onElementChange({ star }, 'star')} />
          <p className="hint">3 corners makes a triangle, 4 a diamond, 6 a hexagon. Tick Star for pointy stars.</p>
        </>
      )}

      {(el.type === 'rect' || el.type === 'ellipse' || el.type === 'polygon') && (
        <>
          <h3>Fill and outline</h3>
          <ColorField label="Fill" value={el.fill} onChange={(fill) => onElementChange({ fill }, 'fill')} />
          <ColorField label="Outline" value={el.stroke} onChange={(stroke) => onElementChange({ stroke }, 'stroke')} />
          <div className="field-grid">
            <NumberField
              label="Outline width"
              value={el.strokeWidth}
              step={0.1}
              min={0}
              unit="mm"
              onChange={(strokeWidth) => onElementChange({ strokeWidth }, 'strokeWidth')}
            />
            {el.type === 'rect' && (
              <NumberField
                label="Corner radius"
                value={el.cornerRadius}
                step={0.5}
                min={0}
                unit="mm"
                onChange={(cornerRadius) => onElementChange({ cornerRadius }, 'cornerRadius')}
              />
            )}
          </div>
        </>
      )}

      {el.type === 'text' && <TextProperties el={el} onChange={onElementChange} />}

      {el.type === 'image' && (
        <>
          <h3>Picture</h3>
          <div className="picker">
            <AssetGrid assets={assets} selectedId={el.assetId}
              onPick={(asset) => onElementChange({ assetId: asset.id }, 'assetId')} />
          </div>
          <button type="button" onClick={onUploadImage}>Upload a new picture…</button>
          <SelectField label="Fit" value={el.fit ?? 'contain'} options={FITS}
            onChange={(fit) => onElementChange({ fit }, 'fit')} />
          <p className="hint">Contain shows the whole picture, cover fills the box and crops, stretch distorts.</p>
        </>
      )}

      {showFields && (el.type === 'text' || el.type === 'image') && (
        <FieldProperties el={el} elements={template.elements} onChange={onElementChange} />
      )}
    </>
  )
}

// Turning an element into a field, naming it, and choosing its kind.
function FieldProperties({ el, elements, onChange }: {
  el: CardElement
  elements: CardElement[]
  onChange: Props['onElementChange']
}) {
  const field = el.field
  const defaultKind: FieldKind = el.type === 'image' ? 'image' : 'text'
  const nameTaken = field && elements.some((other) => other.id !== el.id && other.field?.name === field.name)
  const notANumber = field?.kind === 'number' && el.type === 'text' && el.text.trim() !== '' && isNaN(Number(el.text))

  return (
    <>
      <h3>Field</h3>
      <CheckField
        label="Changes per card"
        value={!!field}
        onChange={(on) => onChange({ field: on ? { name: el.name, kind: defaultKind } : undefined }, 'field')}
      />
      {field && (
        <>
          <TextField label="Field name" value={field.name}
            onChange={(name) => onChange({ field: { ...field, name } }, 'field.name')} />
          {nameTaken && <p className="hint warning-text">Another field already has this name.</p>}
          {el.type === 'text' && (
            <SelectField label="Kind" value={field.kind as (typeof TEXT_FIELD_KINDS)[number]}
              options={TEXT_FIELD_KINDS} onChange={(kind) => onChange({ field: { ...field, kind } }, 'field.kind')} />
          )}
          {notANumber && <p className="hint warning-text">This is a number field, but the sample text isn’t a number.</p>}
        </>
      )}
      {!field && <p className="hint">Fields are the parts you fill in per card, like a name, cost or artwork.</p>}
    </>
  )
}

function TextProperties({ el, onChange }: { el: TextElement; onChange: Props['onElementChange'] }) {
  return (
    <>
      <h3>Text</h3>
      <label className="field">
        <span>Content</span>
        <textarea rows={3} value={el.text} onChange={(e) => onChange({ text: e.target.value }, 'text')} />
      </label>
      <SelectField label="Font" value={el.fontFamily as (typeof FONTS)[number]} options={FONTS}
        onChange={(fontFamily) => onChange({ fontFamily }, 'fontFamily')} />
      <div className="field-grid">
        <NumberField label="Size" value={el.fontSize} step={0.5} min={1} unit="pt"
          onChange={(fontSize) => onChange({ fontSize }, 'fontSize')} />
        <SelectField label="Align" value={el.align} options={ALIGNS} onChange={(align) => onChange({ align }, 'align')} />
      </div>
      <ColorField label="Colour" value={el.fill} onChange={(fill) => onChange({ fill }, 'fill')} />
      <div className="field-row">
        <CheckField label="Bold" value={el.bold} onChange={(bold) => onChange({ bold }, 'bold')} />
        <CheckField label="Italic" value={el.italic} onChange={(italic) => onChange({ italic }, 'italic')} />
      </div>
    </>
  )
}
