// Physical card size. Standard TCG cards (Magic, Pokémon, ...) are 63 × 88 mm.
// We store every position and size in millimetres, so a template means the
// same thing on screen and when printed. Only the canvas converts mm to pixels.
export const CARD_WIDTH_MM = 63
export const CARD_HEIGHT_MM = 88

// A template can turn the card on its side (88 × 63 mm), for things like
// locations or quests. Everything that needs the card's size asks this.
export function cardSize(template: { landscape?: boolean }): { width: number; height: number } {
  return template.landscape
    ? { width: CARD_HEIGHT_MM, height: CARD_WIDTH_MM }
    : { width: CARD_WIDTH_MM, height: CARD_HEIGHT_MM }
}

// Rounded corners, also in mm (most printed cards use about 3 mm).
export const CARD_CORNER_RADIUS_MM = 3

// Printers can't cut perfectly, so important content should stay this far
// inside the edge. The canvas shows this as a dashed "safe area".
export const SAFE_MARGIN_MM = 3

// Font sizes are in points; the canvas works in mm.
export const PT_TO_MM = 25.4 / 72

// A screen at 96 dpi shows about 3.78 pixels per mm. We call that zoom 100%.
export const ACTUAL_SIZE_PX_PER_MM = 96 / 25.4
