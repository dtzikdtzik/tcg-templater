import type { CardElement } from '../editor/types'

// A design is a small drawing made in the asset designer: an icon, a badge,
// a frame... It's built from the same elements as card templates (shapes,
// text, pictures), but has its own size and no fields.
//
// Saving a design turns it into a picture (a PNG) in the asset library. The
// picture remembers which design it came from (Asset.designId). The design
// itself is kept too, so you can come back and change it later; saving again
// replaces the picture everywhere it's used.
export type AssetDesign = {
  id: string
  name: string
  // Which library section the picture goes in. Frames fill the whole card
  // when you add them to a template; icons start small.
  category: 'icons' | 'frames'
  // In millimetres, like everything else.
  width: number
  height: number
  // A colour, or '' for see-through (transparent), which suits most icons.
  background: string
  // Drawing order: the first element is at the bottom, the last on top.
  elements: CardElement[]
  // True when the design changed after it was last saved to the library.
  unsaved: boolean
}
