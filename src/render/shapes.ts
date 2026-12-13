import type Konva from 'konva'
import { PT_TO_MM } from '../editor/card'
import type { CardElement, ImageElement, PolygonElement } from '../editor/types'

// The one place that decides how each element is drawn. It returns plain
// descriptions ("a rectangle with these settings") rather than drawing
// anything, so the editor canvas (React) and the exporter (plain Konva) can
// both use it and always look the same.
export type ShapeSpec =
  | { kind: 'rect'; attrs: Konva.RectConfig }
  | { kind: 'ellipse'; attrs: Konva.EllipseConfig }
  | { kind: 'line'; attrs: Konva.LineConfig }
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
    case 'polygon':
      return [{
        kind: 'line',
        attrs: {
          points: polygonPoints(el),
          closed: true,
          fill: el.fill,
          stroke: el.stroke,
          strokeWidth: el.strokeWidth,
          lineJoin: 'round',
        },
      }]
    case 'text':
      return [{
        kind: 'text',
        attrs: {
          width: el.width,
          height: el.height,
          text: el.text,
          fontSize: el.fontSize * PT_TO_MM,
          fontFamily: el.fontFamily,
          fontStyle: [el.italic && 'italic', el.bold && 'bold'].filter(Boolean).join(' ') || 'normal',
          align: el.align,
          fill: el.fill,
        },
      }]
    case 'image':
      return imageShapes(el, image, placeholders)
  }
}

function imageShapes(el: ImageElement, image: HTMLImageElement | undefined, placeholders: boolean): ShapeSpec[] {
  const { width, height } = el
  if (!image) {
    if (!placeholders) return []
    // A labelled placeholder box until a picture is chosen (or while it loads).
    return [
      { kind: 'rect', attrs: { width, height, fill: 'rgba(228, 224, 216, 0.6)', stroke: '#a39d92', strokeWidth: 0.3,
        dash: [1, 1] } },
      { kind: 'text', attrs: { text: el.field?.name ?? el.name, width, height, align: 'center',
        verticalAlign: 'middle', fontSize: 2.5, fill: '#6f6a62' } },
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

// The corners of a polygon or star, as a flat list [x1, y1, x2, y2, ...].
// We walk around a circle placing corners at equal angles (for a star, every
// other corner is pulled inwards), then stretch the result to fill the box.
export function polygonPoints(el: Pick<PolygonElement, 'sides' | 'star' | 'innerRatio' | 'width' | 'height'>) {
  const sides = Math.max(3, Math.round(el.sides))
  const corners = el.star ? sides * 2 : sides
  const raw: [number, number][] = []
  for (let i = 0; i < corners; i++) {
    // Start at the top (-90°) so shapes point upwards.
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / corners
    const radius = el.star && i % 2 === 1 ? el.innerRatio : 1
    raw.push([Math.cos(angle) * radius, Math.sin(angle) * radius])
  }
  // A triangle doesn't reach the bottom of its circle, so measure the shape's
  // real edges and stretch those to the box edges instead.
  const xs = raw.map(([x]) => x)
  const ys = raw.map(([, y]) => y)
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const spanX = Math.max(...xs) - minX || 1
  const spanY = Math.max(...ys) - minY || 1
  return raw.flatMap(([x, y]) => [((x - minX) / spanX) * el.width, ((y - minY) / spanY) * el.height])
}
