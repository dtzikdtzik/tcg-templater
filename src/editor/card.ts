// Physical card size. Standard TCG cards (Magic, Pokémon, ...) are 63 × 88 mm.
// We store every position and size in millimetres, so a template means the
// same thing on screen and when printed. Only the canvas converts mm to pixels.
export const CARD_WIDTH_MM = 63
export const CARD_HEIGHT_MM = 88

// Rounded corners, also in mm (most printed cards use about 3 mm).
export const CARD_CORNER_RADIUS_MM = 3
