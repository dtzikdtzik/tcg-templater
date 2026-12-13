import type Konva from 'konva'
import type { CardElement, ImageElement, TextElement } from '../editor/types'
import { baselineOffset, fontStyleOf, layoutText } from './textLayout'

// The one place that decides how each element is drawn. It returns plain
// descriptions ("a rectangle with these settings") rather than drawing
// anything, so the editor canvas (React) and the exporter (plain Konva) can
// both use it and always look the same.
export type ShapeSpec =
  | { kind: 'rect'; attrs: Konva.RectConfig }
  | { kind: 'ellipse'; attrs: Konva.EllipseConfig }
  | { kind: 'text'; attrs: Konva.TextConfig }
  | { kind: 'image'; attrs: Konva.ImageConfig }

// `image` is the loaded picture for image elements. `placeholders` decides
// whether an image element with no picture shows a dashed box (in the editor)
// or nothing at all (in exports).
export function shapesFor(el: CardElement, image: HTMLImageElement | undefined, placeholders: boolean): ShapeSpec[] {
  switch (el.type) {
    case 'rect':
      return [{
        kind: 'rect',
        attrs: {
          width: el.width,
          height: el.height,
          fill: el.fill,
          stroke: el.stroke,
          strokeWidth: el.strokeWidth,
          cornerRadius: el.cornerRadius,
        },
      }]
    case 'ellipse':
      return [{
        kind: 'ellipse',
        attrs: {
          x: el.width / 2,
          y: el.height / 2,
          radiusX: el.width / 2,
          radiusY: el.height / 2,
          fill: el.fill,
          stroke: el.stroke,
          strokeWidth: el.strokeWidth,
        },
      }]
    case 'text':
      return textShapes(el)
    case 'image':
      return imageShapes(el, image, placeholders)
  }
}

function imageShapes(el: ImageElement, image: HTMLImageElement | undefined, placeholders: boolean): ShapeSpec[] {
  const { width, height } = el
  if (!image) {
    if (!placeholders) return []
    // An empty picture box shows its field name (or element name) instead,
    // so you can see what goes there. The text grows with the box.
    const label = el.field?.name ?? el.name
    const fontSize = Math.max(1.5, Math.min(5, height * 0.14, (width / Math.max(4, label.length)) * 1.6))
    return [
      { kind: 'rect', attrs: { width, height, fill: 'rgba(228, 224, 216, 0.75)', stroke: '#a39d92', strokeWidth: 0.3,
        dash: [1, 1] } },
      { kind: 'text', attrs: { text: label, width, height, align: 'center', verticalAlign: 'middle', padding: 1,
        fontSize, fontStyle: 'bold', fontFamily: 'Arial', fill: '#6f6a62' } },
    ]
  }

  // An invisible rectangle the size of the box, so the whole box can be
  // clicked and resized even where the picture doesn't reach.
  const hitBox: ShapeSpec = { kind: 'rect', attrs: { width, height, fill: 'rgba(0, 0, 0, 0)' } }
  const ratio = image.naturalWidth / image.naturalHeight

  if ((el.fit ?? 'contain') === 'contain') {
    // Shrink the picture until it fits, then centre it in the box.
    const w = Math.min(width, height * ratio)
    const h = w / ratio
    return [hitBox, { kind: 'image', attrs: { image, x: (width - w) / 2, y: (height - h) / 2, width: w, height: h } }]
  }

  if (el.fit === 'cover') {
    // Fill the whole box, cutting off ("cropping") what sticks out of the
    // picture's middle. `crop` is measured in the picture's own pixels.
    const boxRatio = width / height
    const cropW = ratio > boxRatio ? image.naturalHeight * boxRatio : image.naturalWidth
    const cropH = ratio > boxRatio ? image.naturalHeight : image.naturalWidth / boxRatio
    const crop = { x: (image.naturalWidth - cropW) / 2, y: (image.naturalHeight - cropH) / 2, width: cropW, height: cropH }
    return [{ kind: 'image', attrs: { image, crop, width, height } }]
  }

  return [{ kind: 'image', attrs: { image, width, height } }]
}

// Text is drawn as one Konva Text per styled piece, placed by layoutText().
// Underlines and strike-throughs are thin rectangles drawn alongside.
function textShapes(el: TextElement): ShapeSpec[] {
  const { runs, lineHeight, fontSize } = layoutText(el)
  const outline = (el.outlineWidth ?? 0) > 0
  const shadow: Konva.ShapeConfig = el.shadow
    ? { shadowColor: el.shadowColor ?? '#000000', shadowBlur: fontSize * 0.25, shadowOpacity: 0.6,
      shadowOffset: { x: fontSize * 0.06, y: fontSize * 0.06 } }
    : {}
  // An invisible box, so the whole element can be clicked, not just the letters.
  const shapes: ShapeSpec[] = [{ kind: 'rect', attrs: { width: el.width, height: el.height, fill: 'rgba(0, 0, 0, 0)' } }]
  const baseline = baselineOffset(el, fontSize, lineHeight)
  const thickness = Math.max(0.1, fontSize * 0.06)

  for (const run of runs) {
    shapes.push({
      kind: 'text',
      attrs: {
        x: run.x,
        y: run.y,
        text: run.text,
        fontSize,
        lineHeight: el.lineHeight ?? 1,
        fontFamily: el.fontFamily,
        fontStyle: fontStyleOf(run),
        letterSpacing: el.letterSpacing ?? 0,
        fill: el.fill,
        ...(outline && { stroke: el.outlineColor ?? '#ffffff', strokeWidth: el.outlineWidth, fillAfterStrokeEnabled: true,
          lineJoin: 'round' }),
        ...shadow,
      },
    })
    const lines: number[] = []
    if (run.underline) lines.push(baseline + fontSize * 0.12)
    if (el.strikethrough) lines.push(baseline - fontSize * 0.28)
    for (const y of lines) {
      shapes.push({ kind: 'rect', attrs: { x: run.x, y: run.y + y - thickness / 2, width: run.width, height: thickness,
        fill: el.fill, ...shadow } })
    }
  }
  return shapes
}
