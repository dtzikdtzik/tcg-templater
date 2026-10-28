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
  // The picture itself, stored inline as a "data URL" (the file's bytes as text).
  src: string
}

// A "union" type: a card element is exactly one of these four kinds.
// The `type` field tells them apart.
export type CardElement = RectElement | EllipseElement | TextElement | ImageElement

export type ElementType = CardElement['type']

export type Template = {
  name: string
  background: string
  // Drawing order: the first element is at the bottom, the last on top.
  elements: CardElement[]
}
