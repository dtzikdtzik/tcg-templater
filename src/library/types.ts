// An asset is a picture you can place on cards: an icon, a frame, artwork...
// 'art' holds the sample illustrations; your own pictures go in 'uploads'.
import type { LicenseId } from './licenses'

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
  // Where the picture came from and what you may do with it, for the
  // Credits list. Every part is optional; fill in what you know.
  credit?: AssetCredit
}

export type AssetCredit = {
  // Who made it: an artist's name, or a site like "Kenney".
  author?: string
  // The page you got it from, so you can check the terms again later.
  sourceUrl?: string
  license?: LicenseId
  // For Creative Commons licences: which version, like "4.0" or "3.0".
  licenseVersion?: string
  // Anything else worth remembering: "recoloured", "bought 2026-05", ...
  note?: string
}
