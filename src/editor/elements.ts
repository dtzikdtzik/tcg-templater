import { CARD_HEIGHT_MM, CARD_WIDTH_MM } from './card'
import type { CardElement, ElementType, Template } from './types'

// A short random id, unique enough for elements within one template.
export function newId(): string {
  return 'el-' + Math.random().toString(36).slice(2, 10)
}

const LABELS: Record<ElementType, string> = {
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  text: 'Text',
  image: 'Image',
}

// Builds a new element with sensible defaults, centred on the card.
export function createElement(type: ElementType, existing: CardElement[]): CardElement {
  const count = existing.filter((el) => el.type === type).length + 1
  const width = type === 'text' ? 40 : 20
  const height = type === 'text' ? 8 : 20
  const base = {
    id: newId(),
    name: `${LABELS[type]} ${count}`,
    x: Math.round((CARD_WIDTH_MM - width) / 2),
    y: Math.round((CARD_HEIGHT_MM - height) / 2),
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
      return { ...base, type, src: '' }
  }
}

export function duplicateElement(el: CardElement): CardElement {
  return { ...el, id: newId(), name: `${el.name} copy`, x: el.x + 2, y: el.y + 2 }
}

export function blankTemplate(): Template {
  return { name: 'Untitled template', background: '#ffffff', elements: [] }
}

// A simple classic card layout, so a first-time visitor has something to play with.
export function starterTemplate(): Template {
  const base = { rotation: 0, hidden: false, locked: false }
  const text = { bold: false, italic: false, fontFamily: 'Georgia', fill: '#1f1d1a' }
  return {
    name: 'Starter frame',
    background: '#3d3a35',
    elements: [
      { ...base, id: newId(), type: 'rect', name: 'Frame', x: 3, y: 3, width: 57, height: 82,
        fill: '#efe6d2', stroke: '#8a7a5c', strokeWidth: 0.4, cornerRadius: 2, locked: true },
      { ...base, id: newId(), type: 'rect', name: 'Name bar', x: 5, y: 5, width: 53, height: 7,
        fill: '#fbf7ee', stroke: '#8a7a5c', strokeWidth: 0.3, cornerRadius: 1 },
      { ...base, ...text, id: newId(), type: 'text', name: 'Card name', x: 7, y: 6, width: 40, height: 5,
        text: 'Card Name', fontSize: 9, bold: true, align: 'left' },
      { ...base, id: newId(), type: 'ellipse', name: 'Cost circle', x: 50, y: 5.5, width: 6, height: 6,
        fill: '#c9a54a', stroke: '#6b5520', strokeWidth: 0.3 },
      { ...base, ...text, id: newId(), type: 'text', name: 'Cost', x: 50, y: 6.5, width: 6, height: 4,
        text: '3', fontSize: 9, bold: true, align: 'center' },
      { ...base, id: newId(), type: 'rect', name: 'Art box', x: 5, y: 14, width: 53, height: 38,
        fill: '#b7c4c9', stroke: '#8a7a5c', strokeWidth: 0.3, cornerRadius: 0 },
      { ...base, id: newId(), type: 'rect', name: 'Type bar', x: 5, y: 54, width: 53, height: 6,
        fill: '#fbf7ee', stroke: '#8a7a5c', strokeWidth: 0.3, cornerRadius: 1 },
      { ...base, ...text, id: newId(), type: 'text', name: 'Type line', x: 7, y: 55, width: 49, height: 4,
        text: 'Creature — Type', fontSize: 7, align: 'left' },
      { ...base, ...text, id: newId(), type: 'text', name: 'Rules text', x: 7, y: 62, width: 49, height: 15,
        text: 'Rules text goes here. When this enters play, draw a card.', fontSize: 7, align: 'left' },
      { ...base, id: newId(), type: 'rect', name: 'Stats box', x: 46, y: 78, width: 12, height: 5,
        fill: '#fbf7ee', stroke: '#8a7a5c', strokeWidth: 0.3, cornerRadius: 1 },
      { ...base, ...text, id: newId(), type: 'text', name: 'Stats', x: 46, y: 78.8, width: 12, height: 4,
        text: '2 / 2', fontSize: 8, bold: true, align: 'center' },
    ],
  }
}
