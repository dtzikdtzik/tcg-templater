import type { CardElement, Template, TextElement } from '../editor/types'
import { CheckField, ColorField, NumberField, SelectField, TextField } from './fields'

const FONTS = ['Georgia', 'Times New Roman', 'Arial', 'Verdana', 'Trebuchet MS', 'Courier New', 'Impact'] as const
const ALIGNS = ['left', 'center', 'right'] as const

type Props = {
  template: Template
  selected: CardElement | undefined
  onTemplateChange: (patch: Partial<Template>, key: string) => void
  onElementChange: (patch: Partial<CardElement>, key: string) => void
  onReplaceImage: () => void
}

// Shows editable settings for the selected element, or for the template
// itself when nothing is selected.
export function PropertiesPanel({ template, selected, onTemplateChange, onElementChange, onReplaceImage }: Props) {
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

      {(el.type === 'rect' || el.type === 'ellipse') && (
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
          <h3>Image</h3>
          <button type="button" onClick={onReplaceImage}>
            {el.src ? 'Replace image…' : 'Choose image…'}
          </button>
        </>
      )}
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
