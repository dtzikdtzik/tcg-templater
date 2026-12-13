import { CheckField, ColorField, NumberField } from '../panels/fields'
import type { DrawMode, Pen } from './drawTools'

type Props = {
  mode: DrawMode
  pen: Pen
  onChange: (patch: Partial<Pen>) => void
}

// The right panel while drawing: settings for the next stroke.
export function PenSettings({ mode, pen, onChange }: Props) {
  if (mode === 'eraser') {
    return (
      <>
        <h2>Eraser</h2>
        <p className="hint">
          Drag over a drawing to remove it. The eraser only removes pen drawings, not shapes or text, and it removes
          whole strokes. Changed your mind? Undo brings them back.
        </p>
        <p className="hint">Press V or Esc to go back to selecting.</p>
      </>
    )
  }
  return (
    <>
      <h2>Pen</h2>
      <ColorField label="Colour" value={pen.color} onChange={(color) => onChange({ color })} />
      <div className="field-grid">
        <NumberField label="Size" value={pen.size} step={0.1} min={0.05} unit="mm" onChange={(size) => onChange({ size })} />
        <NumberField label="Smoothing" value={pen.smoothing} step={0.1} min={0}
          onChange={(smoothing) => onChange({ smoothing: Math.min(1, smoothing) })} />
      </div>
      <CheckField label="Close and fill each stroke" value={pen.closed} onChange={(closed) => onChange({ closed })} />
      {pen.closed && <ColorField label="Fill" value={pen.fill} onChange={(fill) => onChange({ fill })} />}
      <p className="hint">
        Press and drag on the canvas to draw. Hold Shift for a straight line. Each stroke becomes its own
        “Drawing” in Layers, so you can move, resize, recolour or delete it later.
      </p>
      <p className="hint">Press V or Esc to go back to selecting.</p>
    </>
  )
}
