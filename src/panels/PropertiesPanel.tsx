import { type KeyboardEvent, type ReactNode, useContext, useMemo, useRef } from 'react'
import type { CardElement, FieldKind, Template, TextElement } from '../editor/types'
import { AssetsContext } from '../library/AssetsContext'
import type { Asset } from '../library/types'
import { iconFinder } from '../render/icons'
import { layoutText } from '../render/textLayout'
import { formatKeys, withKeys } from '../shortcuts'
import { GroupedAssetGrid } from './AssetGrid'
import { CheckField, ColorField, NumberField, SelectField, TextField } from './fields'
import { IconPicker } from './IconPicker'
import { insertAtCursor } from './insertAtCursor'

// Fonts most computers already have. A script ("cursive") font is included,
// but it only looks right where it's installed (Windows and Mac have it).
const FONTS = ['Georgia', 'Times New Roman', 'Palatino Linotype', 'Arial', 'Verdana', 'Trebuchet MS', 'Courier New',
  'Impact', 'Brush Script MT'] as const
const ALIGNS = ['left', 'center', 'right'] as const
const ORIENTATIONS = ['Portrait', 'Landscape'] as const
const WORD_MARKERS: Record<string, string> = { b: '**', i: '*', u: '__' }
const VERTICAL_ALIGNS = ['top', 'middle', 'bottom'] as const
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
        <SelectField label="Card" value={template.landscape ? 'Landscape' : 'Portrait'} options={ORIENTATIONS}
          onChange={(o) => onTemplateChange({ landscape: o === 'Landscape' }, 'landscape')} />
        <p className="hint">Portrait cards are 63 × 88 mm, landscape ones 88 × 63 mm.</p>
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
      <h2>{el.type === 'path' ? 'drawing' : el.type}</h2>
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

      {el.type === 'path' && (
        <>
          <h3>Line</h3>
          <ColorField label="Colour" value={el.stroke} onChange={(stroke) => onElementChange({ stroke }, 'stroke')} />
          <div className="field-grid">
            <NumberField label="Thickness" value={el.strokeWidth} step={0.1} min={0.05} unit="mm"
              onChange={(strokeWidth) => onElementChange({ strokeWidth }, 'strokeWidth')} />
            <NumberField label="Smoothing" value={el.smoothing} step={0.1} min={0}
              onChange={(smoothing) => onElementChange({ smoothing: Math.min(1, smoothing) }, 'smoothing')} />
          </div>
          <CheckField label="Closed shape (filled)" value={el.closed}
            onChange={(closed) => onElementChange({ closed }, 'closed')} />
          {el.closed && <ColorField label="Fill" value={el.fill} onChange={(fill) => onElementChange({ fill }, 'fill')} />}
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
            <GroupedAssetGrid assets={assets} selectedId={el.assetId}
              onPick={(asset) => onElementChange({ assetId: asset.id }, 'assetId')} />
          </div>
          <div className="button-row">
            <button type="button" onClick={onUploadImage}>Upload a new picture…</button>
            <button type="button" disabled={!el.assetId} onClick={() => onElementChange({ assetId: '' }, 'assetId')}
              title="Empty the box. It shows its name until you pick a picture.">No picture</button>
          </div>
          {!el.assetId && (
            <p className="hint">No picture yet, so the box shows its name. Empty boxes are left blank in exports.</p>
          )}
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
  const assetsById = useContext(AssetsContext)
  const overflow = useMemo(() => layoutText(el, iconFinder(assetsById)).overflow, [el, assetsById])
  const textBox = useRef<HTMLTextAreaElement>(null)
  // A toggle button for one on/off text style, like Bold.
  const toggle = (key: 'bold' | 'italic' | 'underline' | 'strikethrough' | 'uppercase', label: ReactNode, title: string) => (
    <button type="button" className="style-toggle" aria-pressed={!!el[key]} title={title}
      onClick={() => onChange({ [key]: !el[key] }, key)}>
      {label}
    </button>
  )

  // While typing in the text box, Ctrl+B, Ctrl+I and Ctrl+U wrap the selected
  // words in **, * or __, the same markers you could type by hand.
  function styleWords(e: KeyboardEvent<HTMLTextAreaElement>) {
    const mod = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey
    const marker = mod ? WORD_MARKERS[e.key.toLowerCase()] : undefined
    if (!marker) return
    e.preventDefault()
    const box = e.currentTarget
    const { selectionStart: start, selectionEnd: end, value } = box
    onChange({ text: value.slice(0, start) + marker + value.slice(start, end) + marker + value.slice(end) }, 'text')
    // Once React has put the new text in the box, select the same words again.
    requestAnimationFrame(() => box.setSelectionRange(start + marker.length, end + marker.length))
  }

  return (
    <>
      <h3>Text</h3>
      <label className="field">
        <span>Content</span>
        <textarea id="text-content" ref={textBox} rows={3} value={el.text} onKeyDown={styleWords} onChange={(e) => onChange({ text: e.target.value }, 'text')} />
      </label>
      <p className="hint">
        Style single words by typing <code>**bold**</code>, <code>*italic*</code> or <code>__underline__</code>, or
        select them and press {formatKeys('Mod+B')}, I or U. Write an asset’s name in curly brackets, like{' '}
        <code>{'{Flame}'}</code>, to show it as an icon.
      </p>
      <IconPicker onInsert={(token) => textBox.current &&
        insertAtCursor(textBox.current, token, (text) => onChange({ text }, 'text'))} />
      {overflow && <p className="hint warning-text">Some text doesn’t fit. Make the box taller or the text smaller.</p>}

      <div className="style-toggles" role="group" aria-label="Text style">
        {toggle('bold', <b>B</b>, withKeys('Bold (whole text)', 'Mod+B'))}
        {toggle('italic', <i>I</i>, withKeys('Italic (whole text)', 'Mod+I'))}
        {toggle('underline', <u>U</u>, withKeys('Underline (whole text)', 'Mod+U'))}
        {toggle('strikethrough', <s>S</s>, 'Strike through')}
        {toggle('uppercase', 'AA', 'ALL CAPITALS')}
      </div>

      <SelectField label="Font" value={el.fontFamily as (typeof FONTS)[number]} options={FONTS}
        onChange={(fontFamily) => onChange({ fontFamily }, 'fontFamily')} />
      <div className="field-grid">
        <NumberField label="Size" value={el.fontSize} step={0.5} min={1} unit="pt"
          onChange={(fontSize) => onChange({ fontSize }, 'fontSize')} />
        <ColorField label="Colour" value={el.fill} onChange={(fill) => onChange({ fill }, 'fill')} />
        <SelectField label="Align" value={el.align} options={ALIGNS} onChange={(align) => onChange({ align }, 'align')} />
        <SelectField label="Vertical" value={el.verticalAlign ?? 'top'} options={VERTICAL_ALIGNS}
          onChange={(verticalAlign) => onChange({ verticalAlign }, 'verticalAlign')} />
        <NumberField label="Line spacing" value={el.lineHeight ?? 1} step={0.05} min={0.5} unit="×"
          onChange={(lineHeight) => onChange({ lineHeight }, 'lineHeight')} />
        <NumberField label="Letter spacing" value={el.letterSpacing ?? 0} step={0.05} unit="mm"
          onChange={(letterSpacing) => onChange({ letterSpacing }, 'letterSpacing')} />
        <CheckField label="Shrink to fit" value={!!el.shrinkToFit}
          onChange={(shrinkToFit) => onChange({ shrinkToFit }, 'shrinkToFit')} />
      </div>

      <h3>Effects</h3>
      <div className="field-grid">
        <NumberField label="Outline width" value={el.outlineWidth ?? 0} step={0.05} min={0} unit="mm"
          onChange={(outlineWidth) => onChange({ outlineWidth }, 'outlineWidth')} />
        <ColorField label="Outline colour" value={el.outlineColor ?? '#ffffff'}
          onChange={(outlineColor) => onChange({ outlineColor }, 'outlineColor')} />
        <CheckField label="Shadow" value={!!el.shadow} onChange={(shadow) => onChange({ shadow }, 'shadow')} />
        {el.shadow && (
          <ColorField label="Shadow colour" value={el.shadowColor ?? '#000000'}
            onChange={(shadowColor) => onChange({ shadowColor }, 'shadowColor')} />
        )}
      </div>
    </>
  )
}
