// An asset is a picture you can place on cards: an icon, a frame, artwork...
export type AssetCategory = 'icons' | 'frames' | 'uploads'

export type Asset = {
  id: string
  name: string
  category: AssetCategory
  // Where the picture comes from: a file shipped with the app, or, for
  // uploads, the file's bytes stored as text (a "data URL").
  src: string
  // Built-in samples can't be renamed or deleted.
  builtIn: boolean
}
