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

// A freehand drawing: one pen stroke from the asset designer's Draw tool.
export type PathElement = BaseElement & {
  type: 'path'
  // The points the pen passed through, as a flat list [x1, y1, x2, y2, ...].
  // Each number is a fraction of the box (0 = left/top edge, 1 = right/bottom
  // edge), so resizing the box stretches the drawing with it.
  points: number[]
  // The line's colour and thickness (in mm; it stays the same when resized).
  stroke: string
  strokeWidth: number
  // 0 draws straight lines between the points; higher values round them off.
  smoothing: number
  // Joins the end back to the start, and fills the inside with `fill`.
  closed: boolean
  fill: string
}

export type TextElement = BaseElement & {
  type: 'text'
  text: string
  // In points (pt), like in Word or Canva. 1 pt = 0.3528 mm.
  fontSize: number
  fontFamily: string
  // Bold and italic apply to the whole text. To style single words, type
  // **bold**, *italic* or __underline__ inside the text itself.
  bold: boolean
  italic: boolean
  align: 'left' | 'center' | 'right'
  fill: string
  // The settings below were added later, so older templates don't have them.
  // The `?` means "may be missing", and the drawing code then uses a default.
  underline?: boolean
  strikethrough?: boolean
  // Show everything in CAPITALS without retyping it.
  uppercase?: boolean
  // Where the text sits in its box, top to bottom. Default: top.
  verticalAlign?: 'top' | 'middle' | 'bottom'
  // Distance between lines, as a multiple of the font size. Default: 1.
  lineHeight?: number
  // Extra space between letters, in mm. Default: 0.
  letterSpacing?: number
  // An outline around each letter, handy for text on top of artwork.
  outlineColor?: string
  // In mm. 0 (the default) means no outline.
  outlineWidth?: number
  // Make the text smaller when it doesn't fit in its box (handy for rules
  // text that's longer on some cards than others). Default: off.
  shrinkToFit?: boolean
  // A soft drop shadow behind the text.
  shadow?: boolean
  shadowColor?: string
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
export type CardElement = RectElement | EllipseElement | PolygonElement | PathElement | TextElement | ImageElement

export type ElementType = CardElement['type']

export type Template = {
  // Bumped when the data format changes, so older files can be upgraded.
  version: number
  name: string
  background: string
  // Landscape cards are 88 mm wide and 63 mm tall. Added later, so it may be
  // missing: missing means portrait.
  landscape?: boolean
  // Drawing order: the first element is at the bottom, the last on top.
  elements: CardElement[]
}
