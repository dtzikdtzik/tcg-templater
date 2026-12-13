import { CheckField, ColorField, NumberField, SelectField, TextField } from '../panels/fields'
import type { AssetDesign } from './types'

const CATEGORIES = ['icons', 'frames'] as const

type Props = {
  design: AssetDesign
  onChange: (patch: Partial<AssetDesign>, key: string) => void
  onDownload: () => void
}

// The right panel when nothing is selected: settings for the whole design.
export function DesignSettings({ design, onChange, onDownload }: Props) {
  const seeThrough = design.background === ''
  return (
    <>
      <h2>Design</h2>
      <TextField label="Name" value={design.name} onChange={(name) => onChange({ name }, 'name')} />
      <SelectField label="Library section" value={design.category} options={CATEGORIES}
        onChange={(category) => onChange({ category }, 'category')} />
      <p className="hint">Frames fill the whole card when you add them to a template. Icons start small.</p>

      <h3>Size</h3>
      <div className="field-grid">
        <NumberField label="Width" value={design.width} min={1} unit="mm"
          onChange={(width) => onChange({ width }, 'width')} />
        <NumberField label="Height" value={design.height} min={1} unit="mm"
          onChange={(height) => onChange({ height }, 'height')} />
      </div>

      <h3>Background</h3>
      <CheckField label="See-through" value={seeThrough}
        onChange={(on) => onChange({ background: on ? '' : '#ffffff' }, 'background')} />
      {!seeThrough && (
        <ColorField label="Colour" value={design.background}
          onChange={(background) => onChange({ background }, 'background')} />
      )}
      <p className="hint">
        See-through (shown as a checkerboard) lets the card show around your icon. Most icons want this.
      </p>

      <h3>Export</h3>
      <button type="button" onClick={onDownload}>Download as PNG</button>

      <p className="hint">Select a shape on the canvas or in Layers to edit it.</p>
    </>
  )
}
