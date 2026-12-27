import { bundledFile } from './builtinTemplates'
import type { Asset, AssetCategory } from '../../library/types'
import { newAssetId } from '../../library/storage'

// Loading the pictures a Card Conjurer card uses, and drawing with them.
//
// Card Conjurer files mostly *point at* pictures instead of containing them:
//   - frames like "/img/frames/m15/regular/m15FrameU.png" live on the Card
//     Conjurer website. Those sites block other apps from reading them, but
//     the same files are in a public copy of Card Conjurer on GitHub, so we
//     fetch them from there.
//   - art you added by link is often wrapped in a "proxy" address, like
//     "https://api.codetabs.com/v1/proxy?quest=<the real link>". Those proxy
//     services come and go, so we try the real link first.
//   - pictures you uploaded are stored inside the file as data URLs.

export const CARD_CONJURER_FILES = 'https://raw.githubusercontent.com/Investigamer/cardconjurer/master'

// Where to try loading a Card Conjurer picture address from, best first.
export function candidateUrls(src: string, base = CARD_CONJURER_FILES): string[] {
  if (!src) return []
  if (src.startsWith('data:') || src.startsWith('blob:')) return [src]
  // Site paths like "/img/black.png", or full links to a Card Conjurer you ran
  // on your own computer ("http://localhost:8080/img/black.png").
  const local = src.match(/^(?:https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?)?(\/(?:img|data)\/.*)$/)
  if (local) return [base + local[1]]
  // A relative address, like "custom/11-20-22/black.png".
  if (!/^[a-z]+:/i.test(src)) return [base.replace(/\/$/, '') + '/' + src.replace(/^\//, '')]
  const proxied = src.match(/[?&](?:quest|url)=(https?:\/\/.+)$/)
  if (proxied) return [decodeURIComponentSafe(proxied[1]), src]
  return [src]
}

function decodeURIComponentSafe(text: string) {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

// True for Card Conjurer's "no picture" placeholders.
export function isBlank(src: string | undefined) {
  return !src || /\/blank\.png$/.test(src)
}

// Loads pictures, each address only once, even when 50 cards use it.
export class PictureLoader {
  private cache = new Map<string, Promise<Loaded | null>>()
  failed = new Set<string>()
  // Pictures that come with the file itself (a .cct template's own pictures),
  // and where relative addresses like "custom/frame.png" are found.
  private extra: Map<string, Blob>
  private base: string
  constructor(extra: Map<string, Blob> = new Map(), base = CARD_CONJURER_FILES) {
    this.extra = extra
    this.base = base
  }

  async load(src: string): Promise<HTMLImageElement | null> {
    return (await this.loadBoth(src))?.image ?? null
  }

  // The picture as a data URL, to store in the asset library as it is.
  async dataUrl(src: string): Promise<string | null> {
    const loaded = await this.loadBoth(src)
    if (!loaded) return null
    if (src.startsWith('data:')) return src
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(loaded.blob)
    })
  }

  private loadBoth(src: string): Promise<Loaded | null> {
    let promise = this.cache.get(src)
    if (!promise) {
      promise = this.fetchFirst(src).then((loaded) => {
        if (!loaded) this.failed.add(src)
        return loaded
      })
      this.cache.set(src, promise)
    }
    return promise
  }

  private async fetchFirst(src: string): Promise<Loaded | null> {
    if (src.startsWith('templateasset:')) {
      const blob = this.extra.get(src.slice('templateasset:'.length))
      return blob ? blobToImage(blob) : null
    }
    // Pictures from cardconjurer.com's free templates: we have our own copies.
    const bundled = bundledFile(src)
    for (const url of bundled ? [bundled] : candidateUrls(src, this.base)) {
      try {
        // Reading the bytes ourselves (instead of pointing an <img> at the
        // link) means the picture can be copied into our own canvas later.
        const response = await fetch(url)
        if (!response.ok) continue
        const loaded = await blobToImage(await response.blob())
        if (loaded) return loaded
      } catch {
        // Try the next address.
      }
    }
    return null
  }
}

type Loaded = { image: HTMLImageElement; blob: Blob }

async function blobToImage(blob: Blob): Promise<Loaded | null> {
  const url = URL.createObjectURL(blob)
  try {
    return { image: await urlToImage(url), blob }
  } catch {
    return null
  }
  // The object URL stays alive: the image keeps using it while we draw.
}

function urlToImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not read picture'))
    image.src = url
  })
}

// ----- Drawing -----

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width)
  canvas.height = Math.round(height)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser cannot draw pictures.')
  return { canvas, context }
}

// The picture's size in pixels. SVG files sometimes report 0.
export function sizeOf(image: HTMLImageElement) {
  return { width: image.naturalWidth || image.width || 100, height: image.naturalHeight || image.height || 100 }
}

// True if nothing at all was drawn on the canvas.
export function isEmpty(canvas: HTMLCanvasElement) {
  const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
  for (let i = 3; i < data.length; i += 4) if (data[i] !== 0) return false
  return true
}

// ----- Collecting new assets -----

// Gathers the pictures an import adds to the library. The same picture is
// only added once, and a picture that's already in your library (say, from
// importing the same file before) is reused instead of copied again.
export class AssetBag {
  readonly added: Asset[] = []
  private bySrc = new Map<string, string>()
  // Icons by "group|code", so two symbol sets can both have a {1}.
  private byGroupCode = new Map<string, string>()
  // Every asset id that uses a code, across your whole library.
  private codeOwners = new Map<string, Set<string>>()

  private group: string
  constructor(existing: Asset[], group: string) {
    this.group = group
    for (const asset of existing) {
      if (!asset.builtIn) this.bySrc.set(asset.src, asset.id)
      this.noteCode(asset)
    }
  }

  private noteCode(asset: Asset) {
    if (!asset.code) return
    const code = asset.code.toLowerCase()
    this.byGroupCode.set(`${asset.group ?? ''}|${code}`, asset.id)
    const owners = this.codeOwners.get(code) ?? new Set()
    owners.add(asset.id)
    this.codeOwners.set(code, owners)
  }

  add(name: string, category: AssetCategory, src: string, extra: Partial<Asset> = {}): string {
    const known = this.bySrc.get(src)
    if (known) return known
    const asset: Asset = { id: newAssetId(), name, category, src, builtIn: false, group: this.group,
      // Card Conjurer's frames and symbols mostly copy Magic: The Gathering's,
      // which belong to Wizards of the Coast.
      credit: { sourceUrl: 'https://cardconjurer.app', license: 'unknown',
        note: 'Imported from Card Conjurer. Likely Wizards of the Coast trade dress: private use only.' },
      ...extra }
    this.added.push(asset)
    this.bySrc.set(src, asset.id)
    this.noteCode(asset)
    return asset.id
  }

  // Adds a symbol for writing in text, like {skull}, unless that symbol set
  // already has it (from this import or an earlier one). `make` loads the
  // picture. Returns what to write between the brackets, or undefined if the
  // picture couldn't be loaded.
  async icon(code: string, group: string, name: string, make: () => Promise<string | null>) {
    code = code.toLowerCase()
    let id = this.byGroupCode.get(`${group}|${code}`)
    if (!id) {
      const src = await make()
      if (!src) return undefined
      id = this.add(name, 'icons', src, { code, group })
    }
    // If another icon in your library has the same code (say, a {1} from a
    // different card game), the code alone could mean either. Then we write
    // the icon's id instead, which always means this one.
    return this.codeOwners.get(code)?.size === 1 ? code : id
  }
}
