// The shape of a template's data. Every size and position is in millimetres,
// measured from the card's top-left corner.

type BaseElement = {
  id: string
  // A human-readable label shown in the Layers panel, e.g. "Card name".
  name: string
  x: number
  y: number
  width: number
  height: number
  // Degrees, clockwise.
  rotation: number
  hidden: boolean
  // Locked elements can't be clicked or dragged on the canvas.
  locked: boolean
  // Set when this element is a *field*: a part that changes from card to card.
  field?: FieldInfo
}

// What kind of value a field holds. Text and number fields go on text
// elements; image fields go on image elements.
export type FieldKind = 'text' | 'number' | 'image'

export type FieldInfo = {
  // The name you'll fill in per card, e.g. "Casting Cost".
  name: string
  kind: FieldKind
}

export type RectElement = BaseElement & {
  type: 'rect'
  fill: string
  stroke: string
  strokeWidth: number
  cornerRadius: number
}

export type EllipseElement = BaseElement & {
  type: 'ellipse'
  fill: string
  stroke: string
  strokeWidth: number
}

// A regular polygon (triangle, hexagon...) or, with `star` on, a star with
// that many points. It is stretched to fill its box, like the ellipse.
export type PolygonElement = BaseElement & {
  type: 'polygon'
  // How many corners (or star points): 3 or more.
  sides: number
  star: boolean
  // For stars: how far in the inner corners sit, from 0.1 (spiky) to 0.9 (blunt).
  innerRatio: number
  fill: string
  stroke: string
  strokeWidth: number
}

export type TextElement = BaseElement & {
  type: 'text'
  text: string
  // In points (pt), like in Word or Canva. 1 pt = 0.3528 mm.
  fontSize: number
  fontFamily: string
  bold: boolean
  italic: boolean
  align: 'left' | 'center' | 'right'
  fill: string
}

export type ImageElement = BaseElement & {
  type: 'image'
  // Which picture from the asset library to show ('' for none yet).
  assetId: string
  // How the picture fills the element's box when their shapes differ:
  // contain = show it all, cover = fill the box and crop, stretch = distort.
  fit: ImageFit
}

export type ImageFit = 'contain' | 'cover' | 'stretch'

// A "union" type: a card element is exactly one of these kinds.
// The `type` field tells them apart.
export type CardElement = RectElement | EllipseElement | PolygonElement | TextElement | ImageElement

export type ElementType = CardElement['type']

export type Template = {
  // Bumped when the data format changes, so older files can be upgraded.
  version: number
  name: string
  background: string
  // Drawing order: the first element is at the bottom, the last on top.
  elements: CardElement[]
}
