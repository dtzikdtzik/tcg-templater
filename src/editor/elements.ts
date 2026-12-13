import { CARD_HEIGHT_MM, CARD_WIDTH_MM } from './card'
import { TEMPLATE_VERSION } from './storage'
import type { CardElement, ElementType, ImageElement, Template } from './types'

// A short random id, unique enough for elements within one template.
export function newId(): string {
  return 'el-' + Math.random().toString(36).slice(2, 10)
}

const LABELS: Record<ElementType, string> = {
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  polygon: 'Polygon',
  path: 'Drawing',
  text: 'Text',
  image: 'Image',
}

// The space new elements are placed in: the card, unless you say otherwise
// (the asset designer passes the size of the asset being drawn).
export type Area = { width: number; height: number }
const CARD_AREA: Area = { width: CARD_WIDTH_MM, height: CARD_HEIGHT_MM }

// Builds a new element with sensible defaults, centred in the area.
export function createElement(type: ElementType, existing: CardElement[], area: Area = CARD_AREA): CardElement {
  const count = existing.filter((el) => el.type === type).length + 1
  // Text boxes are wide and short, empty picture boxes a good size for art.
  // Never bigger than most of the area, so they fit on small icons too.
  const size = type === 'text' ? { width: 40, height: 8 }
    : type === 'image' ? { width: 40, height: 30 } : { width: 20, height: 20 }
  const width = round(Math.min(size.width, area.width * 0.8))
  const height = round(Math.min(size.height, area.height * 0.8))
  const base = {
    id: newId(),
    name: `${LABELS[type]} ${count}`,
    x: round((area.width - width) / 2),
    y: round((area.height - height) / 2),
    width,
    height,
    rotation: 0,
    hidden: false,
    locked: false,
  }

  switch (type) {
    case 'rect':
      return { ...base, type, fill: '#d9cfb8', stroke: '#5b4f3a', strokeWidth: 0.3, cornerRadius: 1 }
    case 'ellipse':
      return { ...base, type, fill: '#b8cfd9', stroke: '#3a4f5b', strokeWidth: 0.3 }
    case 'polygon':
      return { ...base, type, sides: 5, star: true, innerRatio: 0.45, fill: '#e8c15a', stroke: '#6b5216',
        strokeWidth: 0.3 }
    case 'path':
      // Drawings are normally made with the Draw tool (see editor/drawing.ts);
      // this is just a short wavy line in case one is added another way.
      return { ...base, type, points: [0, 0.5, 0.33, 0, 0.66, 1, 1, 0.5], stroke: '#1f1d1a', strokeWidth: 0.5,
        smoothing: 0.5, closed: false, fill: '#e8c15a' }
    case 'text':
      return {
        ...base,
        type,
        text: 'Text',
        fontSize: 10,
        fontFamily: 'Georgia',
        bold: false,
        italic: false,
        align: 'left',
        fill: '#1f1d1a',
      }
    case 'image':
      return { ...base, type, assetId: '', fit: 'contain' }
  }
}

// A new image element showing a library asset. `size` is the picture's size in
// pixels; we keep its shape and fit it inside `maxMm`. Pass `at` to centre it
// on a point (in card mm), e.g. where something was dropped.
export function createImageElement(
  existing: CardElement[],
  asset: { id: string; name: string },
  size: { width: number; height: number },
  maxMm: { width: number; height: number },
  at?: { x: number; y: number },
): ImageElement {
  const el = createElement('image', existing) as ImageElement
  const scale = Math.min(maxMm.width / size.width, maxMm.height / size.height)
  const width = round(size.width * scale)
  const height = round(size.height * scale)
  const centre = at ?? { x: CARD_WIDTH_MM / 2, y: CARD_HEIGHT_MM / 2 }
  return {
    ...el,
    name: asset.name,
    assetId: asset.id,
    width,
    height,
    x: round(centre.x - width / 2),
    y: round(centre.y - height / 2),
  }
}

function round(value: number) {
  return Number(value.toFixed(2))
}

export function duplicateElement(el: CardElement): CardElement {
  return { ...el, id: newId(), name: `${el.name} copy`, x: el.x + 2, y: el.y + 2 }
}

export function blankTemplate(): Template {
  return { version: TEMPLATE_VERSION, name: 'Untitled template', background: '#ffffff', elements: [] }
}

// A simple classic card layout, so a first-time visitor has something to play
// with. The parts that change per card are marked as fields.
export function starterTemplate(): Template {
  const base = { rotation: 0, hidden: false, locked: false }
  const text = { bold: false, italic: false, fontFamily: 'Georgia', fill: '#1f1d1a' }
  return {
    version: TEMPLATE_VERSION,
    name: 'Starter frame',
    background: '#3d3a35',
    elements: [
      { ...base, id: newId(), type: 'rect', name: 'Frame', x: 3, y: 3, width: 57, height: 82,
        fill: '#efe6d2', stroke: '#8a7a5c', strokeWidth: 0.4, cornerRadius: 2, locked: true },
      { ...base, id: newId(), type: 'rect', name: 'Name bar', x: 5, y: 5, width: 53, height: 7,
        fill: '#fbf7ee', stroke: '#8a7a5c', strokeWidth: 0.3, cornerRadius: 1 },
      { ...base, ...text, id: newId(), type: 'text', name: 'Card name', x: 7, y: 6, width: 40, height: 5,
        text: 'Card Name', fontSize: 9, bold: true, align: 'left', field: { name: 'Name', kind: 'text' } },
      { ...base, id: newId(), type: 'image', name: 'Cost badge', x: 50, y: 5, width: 7, height: 7,
        assetId: 'builtin:icons/cost-badge', fit: 'contain' },
      { ...base, ...text, id: newId(), type: 'text', name: 'Cost', x: 50, y: 6.5, width: 7, height: 4,
        text: '3', fontSize: 9, bold: true, align: 'center', field: { name: 'Casting Cost', kind: 'number' } },
      { ...base, id: newId(), type: 'rect', name: 'Art box', x: 5, y: 14, width: 53, height: 38,
        fill: '#b7c4c9', stroke: '#8a7a5c', strokeWidth: 0.3, cornerRadius: 0 },
      { ...base, id: newId(), type: 'image', name: 'Art', x: 5, y: 14, width: 53, height: 38,
        assetId: '', fit: 'cover', field: { name: 'Art', kind: 'image' } },
      { ...base, id: newId(), type: 'rect', name: 'Type bar', x: 5, y: 54, width: 53, height: 6,
        fill: '#fbf7ee', stroke: '#8a7a5c', strokeWidth: 0.3, cornerRadius: 1 },
      { ...base, ...text, id: newId(), type: 'text', name: 'Type line', x: 7, y: 55, width: 49, height: 4,
        text: 'Creature — Type', fontSize: 7, align: 'left', field: { name: 'Type', kind: 'text' } },
      { ...base, ...text, id: newId(), type: 'text', name: 'Rules text', x: 7, y: 62, width: 49, height: 14, lineHeight: 1.15,
        text: '**Swift.** When this enters play, pay {Coin} to draw a card.\n*A spark is all it takes.*', fontSize: 7, align: 'left',
        field: { name: 'Rules', kind: 'text' } },
      { ...base, id: newId(), type: 'image', name: 'Attack icon', x: 37, y: 78, width: 5, height: 5,
        assetId: 'builtin:icons/sword', fit: 'contain' },
      { ...base, ...text, id: newId(), type: 'text', name: 'Attack', x: 42, y: 78.8, width: 5, height: 4,
        text: '2', fontSize: 9, bold: true, align: 'center', field: { name: 'Attack', kind: 'number' } },
      { ...base, id: newId(), type: 'image', name: 'Defense icon', x: 48, y: 78, width: 5, height: 5,
        assetId: 'builtin:icons/shield', fit: 'contain' },
      { ...base, ...text, id: newId(), type: 'text', name: 'Defense', x: 53, y: 78.8, width: 5, height: 4,
        text: '2', fontSize: 9, bold: true, align: 'center', field: { name: 'Defense', kind: 'number' } },
    ],
  }
}
