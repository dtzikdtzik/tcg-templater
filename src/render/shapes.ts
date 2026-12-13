import type Konva from 'konva'
import type { CardElement, ImageElement, PolygonElement, TextElement } from '../editor/types'
import type { Asset } from '../library/types'
import { iconFinder } from './icons'
import { baselineOffset, fontStyleOf, ICON_SCALE, layoutText } from './textLayout'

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

// The pictures an element may need: the asset library (to look up icon names
// in text) and the pictures that have finished loading, by asset id.
export type Pictures = { assets: Map<string, Asset>; images: Map<string, HTMLImageElement> }

// `placeholders` decides whether an image element with no picture shows a
// dashed box (in the editor) or nothing at all (in exports).
export function shapesFor(el: CardElement, pictures: Pictures, placeholders: boolean): ShapeSpec[] {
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
    case 'path':
      return [{
        kind: 'line',
        attrs: {
          points: el.points.map((value, i) => value * (i % 2 === 0 ? el.width : el.height)),
          tension: el.smoothing,
          closed: el.closed,
          fill: el.closed ? el.fill : undefined,
          stroke: el.stroke,
          strokeWidth: el.strokeWidth,
          lineCap: 'round',
          lineJoin: 'round',
          // Thin lines are hard to click, so the clickable area is a bit wider.
          hitStrokeWidth: Math.max(el.strokeWidth, 1.5),
        },
      }]
    case 'text':
      return textShapes(el, pictures)
    case 'image':
      return imageShapes(el, pictures.images.get(el.assetId), placeholders)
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

  if ((el.fit ?? 'contain') === 'contain') return [hitBox, containedImage(image, 0, 0, width, height)]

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

// The picture shrunk until it fits the box, keeping its shape, and centred.
function containedImage(image: HTMLImageElement, x: number, y: number, width: number, height: number): ShapeSpec {
  const ratio = image.naturalWidth / image.naturalHeight
  const w = Math.min(width, height * ratio)
  const h = w / ratio
  return { kind: 'image', attrs: { image, x: x + (width - w) / 2, y: y + (height - h) / 2, width: w, height: h } }
}

// Text is drawn as one Konva Text per styled piece, placed by layoutText().
// Underlines and strike-throughs are thin rectangles drawn alongside, and
// icons are small pictures.
function textShapes(el: TextElement, { assets, images }: Pictures): ShapeSpec[] {
  const { runs, lineHeight, fontSize } = layoutText(el, iconFinder(assets))
  const outline = (el.outlineWidth ?? 0) > 0
  const shadow: Konva.ShapeConfig = el.shadow
    ? { shadowColor: el.shadowColor ?? '#000000', shadowBlur: fontSize * 0.25, shadowOpacity: 0.6,
      shadowOffset: { x: fontSize * 0.06, y: fontSize * 0.06 } }
    : {}
  // An invisible box, so the whole element can be clicked, not just the letters.
  const shapes: ShapeSpec[] = [{ kind: 'rect', attrs: { width: el.width, height: el.height, fill: 'rgba(0, 0, 0, 0)' } }]
  const baseline = baselineOffset(el, fontSize, lineHeight)
  const thickness = Math.max(0.1, fontSize * 0.06)

  // Icons sit centred on the middle of the capital letters, like a word would.
  const iconSize = fontSize * ICON_SCALE
  const iconTop = baseline - fontSize * 0.35 - iconSize / 2

  for (const run of runs) {
    if (run.icon) {
      // Until the picture has loaded (or if it's missing) the space stays empty.
      const image = images.get(run.icon)
      if (image) shapes.push(containedImage(image, run.x + (run.width - iconSize) / 2, run.y + iconTop, iconSize, iconSize))
      continue
    }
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
