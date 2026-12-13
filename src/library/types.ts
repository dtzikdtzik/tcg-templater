// An asset is a picture you can place on cards: an icon, a frame, artwork...
// 'art' holds the sample illustrations; your own pictures go in 'uploads'.
export type AssetCategory = 'icons' | 'frames' | 'art' | 'uploads'

export type Asset = {
  id: string
  name: string
  category: AssetCategory
  // Where the picture comes from: a file shipped with the app, or, for
  // uploads, the file's bytes stored as text (a "data URL").
  src: string
  // Built-in samples can't be renamed or deleted.
  builtIn: boolean
  // Set when the picture was drawn in the asset designer: which design it
  // came from, so you can open it there again and change it.
  designId?: string
  // An optional short code for writing this picture into text, like {R}.
  // See render/icons.ts.
  code?: string
  // Built-in samples are grouped by art style, like "Gilded Arcana".
  group?: string
}
