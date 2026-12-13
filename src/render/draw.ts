import Konva from 'konva'
import type { CardElement } from '../editor/types'
import type { Asset } from '../library/types'
import { shapesFor, type ShapeSpec } from './shapes'

// Drawing elements off-screen into a picture. Card exports (exportCards.ts)
// and the asset designer's "Save to asset library" both use this. It's kept
// apart from exportCards.ts so the asset designer doesn't have to load the
// big PDF and zip libraries.

// Print quality: 300 dots per inch, which is about 11.8 pixels per mm.
// A 63 × 88 mm card becomes a 744 × 1039 pixel image.
export const PRINT_DPI = 300
export const PX_PER_MM = PRINT_DPI / 25.4

// Anything drawn from elements: a card, or a design from the asset designer.
// An empty `background` means see-through (transparent).
export type Drawing = { width: number; height: number; background: string; elements: CardElement[] }

// `pxPerMm` sets how sharp the picture is: more pixels per mm, more detail.
export async function renderDrawing(drawing: Drawing, assets: Map<string, Asset>,
  pxPerMm = PX_PER_MM): Promise<HTMLCanvasElement> {
  const images = await loadImages(drawing.elements, assets)

  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: Math.round(drawing.width * pxPerMm),
    height: Math.round(drawing.height * pxPerMm),
    scaleX: pxPerMm,
    scaleY: pxPerMm,
  })
  const layer = new Konva.Layer()
  stage.add(layer)

  if (drawing.background) {
    layer.add(new Konva.Rect({ width: drawing.width, height: drawing.height, fill: drawing.background }))
  }
  for (const el of drawing.elements) {
    if (el.hidden) continue
    const group = new Konva.Group({ x: el.x, y: el.y, rotation: el.rotation })
    const image = el.type === 'image' ? images.get(el.assetId) : undefined
    for (const spec of shapesFor(el, image, false)) group.add(createNode(spec))
    layer.add(group)
  }

  // Draw the exact area even if nothing reaches the edges (important for
  // see-through backgrounds, where nothing else marks the size).
  const canvas = layer.toCanvas({ x: 0, y: 0, width: stage.width(), height: stage.height(), pixelRatio: 1 })
  stage.destroy()
  return canvas
}

function createNode(spec: ShapeSpec): Konva.Shape {
  switch (spec.kind) {
    case 'rect':
      return new Konva.Rect(spec.attrs)
    case 'ellipse':
      return new Konva.Ellipse(spec.attrs)
    case 'line':
      return new Konva.Line(spec.attrs)
    case 'text':
      return new Konva.Text(spec.attrs)
    case 'image':
      return new Konva.Image(spec.attrs)
  }
}

// Loads every picture the elements use, and waits until they're all ready.
async function loadImages(elements: CardElement[], assets: Map<string, Asset>) {
  const ids = new Set(elements.map((el) => (el.type === 'image' ? el.assetId : '')).filter(Boolean))
  const loaded = new Map<string, HTMLImageElement>()
  await Promise.all(
    [...ids].map(async (id) => {
      const asset = assets.get(id)
      if (!asset) return
      const img = new window.Image()
      img.src = asset.src
      try {
        await img.decode()
        loaded.set(id, img)
      } catch {
        // A broken picture is left out rather than stopping the whole export.
      }
    }),
  )
  return loaded
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image.'))), 'image/png'),
  )
}

