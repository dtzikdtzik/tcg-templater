import { PT_TO_MM } from '../../editor/card'
import { TEMPLATE_VERSION } from '../../editor/storage'
import type { CardElement, ImageElement, TextElement } from '../../editor/types'
import { newCardId } from '../../project/cards'
import type { Card } from '../../project/types'
import type { ImportOptions, ImportResult } from './index'
import { AssetBag, candidateUrls, isBlank, isEmpty, makeCanvas, PictureLoader, sizeOf } from './pictures'
import { codesIn, convertText } from './textCodes'

// Importer for files saved by the MTG version of Card Conjurer
// (cardconjurer.app and the copies people run themselves). "Download all
// saved cards" there gives a .cardconjurer file: a list of
//   { key: "Card name", data: { frames, text, artSource, ... } }
//
// Every Card Conjurer card carries its whole look: which frame pictures are
// stacked on top of each other, where its text boxes are, how its art is
// zoomed. Here, cards share one template instead. So the import builds:
//   - one template with an Art picture, a Frame picture, the text boxes, a
//     set symbol, and a few hidden info fields (artist, rarity...)
//   - for each card: its frame stack flattened into one picture, its art
//     cropped and zoomed exactly as you had it, and its text, translated
//     into this app's *italic* / **bold** / {icon} style.

// ----- The file's shape (only the parts we use) -----

export type LegacyFrame = {
  name?: string
  src: string
  masks?: { src: string; name?: string }[]
  bounds?: { x?: number; y?: number; width?: number; height?: number }
  opacity?: number
  mode?: GlobalCompositeOperation
  erase?: boolean
  colorOverlayCheck?: boolean
  colorOverlay?: string
}

export type LegacyText = {
  name?: string
  text?: string
  x?: number
  y?: number
  width?: number
  height?: number
  size?: number
  font?: string
  color?: string
  align?: 'left' | 'center' | 'right'
  oneLine?: boolean
  manaCost?: boolean
}

export type LegacyCardData = {
  width: number
  height: number
  marginX?: number
  marginY?: number
  version?: string
  frames: LegacyFrame[]
  artSource?: string
  artX?: number
  artY?: number
  artZoom?: number
  artRotate?: string | number
  setSymbolSource?: string
  setSymbolX?: number
  setSymbolY?: number
  setSymbolZoom?: number
  watermarkSource?: string
  watermarkX?: number
  watermarkY?: number
  watermarkZoom?: number
  watermarkLeft?: string
  watermarkOpacity?: number
  text: Record<string, LegacyText>
  infoArtist?: string
  infoRarity?: string
  infoSet?: string
  infoNumber?: string
}

export type LegacySavedCard = { key: string; data: LegacyCardData }

export function isLegacyFile(data: unknown): data is LegacySavedCard[] {
  return Array.isArray(data) && data.length > 0 &&
    data.every((item) => item && typeof item.key === 'string' && item.data && Array.isArray(item.data.frames))
}

// ----- Symbols -----

// The symbols Card Conjurer can draw inside text, like {u} or {2/w}. Each is
// a picture at /img/manaSymbols/<name>.svg.
const SYMBOLS = new Set([
  ...Array.from({ length: 21 }, (_, i) => String(i)),
  'w', 'u', 'b', 'r', 'g', 'c', 'x', 'y', 'z', 't', 'untap', 'e', 's', 'oldtap', 'originaltap', 'purple', 'a', 'inf',
  'wu', 'wb', 'ub', 'ur', 'br', 'bg', 'rg', 'rw', 'gw', 'gu', '2w', '2u', '2b', '2r', '2g', 'wp', 'up', 'bp', 'rp',
  'gp', 'p', 'wup', 'wbp', 'ubp', 'urp', 'brp', 'bgp', 'rgp', 'rwp', 'gwp', 'gup', 'purplew', 'purpleu', 'purpleb',
  'purpler', 'purpleg', '2purple', 'purplep', 'chaos', 'tk', 'planeswalker', 'half', 'snow', 'star',
  ...['+', '-'].flatMap((sign) => Array.from({ length: 10 }, (_, i) => sign + i)),
])

// "{2/U}" and "{2u}" both mean the same symbol.
export function symbolName(code: string) {
  const name = code.toLowerCase().replace(/\//g, '')
  return SYMBOLS.has(name) ? name : undefined
}

// ----- Fonts -----

// Card Conjurer uses Magic's own fonts, which most computers don't have.
// These are the closest everyday fonts.
function fontFor(font = 'mplantin'): Pick<TextElement, 'fontFamily' | 'bold' | 'italic'> {
  if (font.startsWith('beleren')) return { fontFamily: 'Georgia', bold: true, italic: false }
  if (font === 'mplantin-i') return { fontFamily: 'Palatino Linotype', bold: false, italic: true }
  if (font.startsWith('matrix') || font.startsWith('goudy')) return { fontFamily: 'Times New Roman', bold: true, italic: false }
  if (font.startsWith('gotham')) return { fontFamily: 'Arial', bold: true, italic: false }
  return { fontFamily: 'Palatino Linotype', bold: false, italic: false }
}

// "white" -> "#ffffff", so the colour picker in Properties understands it.
function hexColor(color: string | undefined, fallback = '#000000') {
  if (!color) return fallback
  const { context } = makeCanvas(1, 1)
  context.fillStyle = fallback
  context.fillStyle = color
  return context.fillStyle.startsWith('#') ? context.fillStyle : fallback
}

// ----- The import -----

// Pictures are made at about 300 dots per inch, enough for printing.
const RENDER_WIDTH = 750

const base = { rotation: 0, hidden: false, locked: false }

export async function importLegacy(files: { name: string; cards: LegacySavedCard[] }[],
  options: ImportOptions): Promise<ImportResult> {
  const notes: string[] = []
  const report = options.onProgress ?? (() => {})

  // The same card saved in two files (identical in every detail) is kept once.
  const seen = new Set<string>()
  const saved: LegacySavedCard[] = []
  let duplicates = 0
  for (const file of files) {
    for (const card of file.cards) {
      const fingerprint = JSON.stringify(card)
      if (seen.has(fingerprint)) {
        duplicates++
        continue
      }
      seen.add(fingerprint)
      saved.push(card)
    }
  }
  if (duplicates) notes.push(`Skipped ${duplicates} card${duplicates === 1 ? '' : 's'} that appeared in more than one file.`)
  if (saved.length === 0) throw new Error('These files have no cards in them.')

  const first = saved[0].data
  const landscape = first.width > first.height
  const W = landscape ? 88 : 63
  const H = landscape ? 63 : 88
  const RW = RENDER_WIDTH * (landscape ? 88 / 63 : 1)
  const RH = RW * (H / W)
  if (saved.some((c) => (c.data.marginX ?? 0) > 0 || (c.data.marginY ?? 0) > 0)) {
    notes.push('Some cards had print margins (bleed) in Card Conjurer. They were imported without them.')
  }

  const projectName = files.map((f) => f.name.replace(/\.cardconjurer$/i, '')).join(' + ')
  const bag = new AssetBag(options.existing, `Card Conjurer: ${projectName}`)
  const loader = new PictureLoader()

  // ----- Text boxes: one per kind of text found on any card -----
  const textKeys: string[] = []
  const textStyle = new Map<string, LegacyText>()
  let movedText = false
  for (const { data } of saved) {
    for (const [key, t] of Object.entries(data.text ?? {})) {
      const known = textStyle.get(key)
      if (!known) {
        textKeys.push(key)
        textStyle.set(key, t)
      } else if (Math.abs((known.y ?? 0) - (t.y ?? 0)) > 0.01 || Math.abs((known.x ?? 0) - (t.x ?? 0)) > 0.01) {
        movedText = true
      }
    }
  }
  if (movedText) {
    notes.push('A few cards had their text boxes in different places (for example transform or saga cards). ' +
      'All cards now use one layout, so check those cards and adjust the template if needed.')
  }

  // ----- Symbols used in text: load each one once -----
  const symbolCodes = new Set<string>()
  for (const { data } of saved) {
    for (const t of Object.values(data.text ?? {})) {
      for (const code of codesIn(t.text ?? '', !!t.manaCost)) {
        const name = symbolName(code)
        if (name) symbolCodes.add(name)
      }
    }
  }
  const symbols = new Map<string, string>()
  let step = 0
  const total = symbolCodes.size + saved.length
  for (const name of symbolCodes) {
    report(++step, total, 'Loading symbols')
    if (bag.hasCode(name)) {
      symbols.set(name, name)
      continue
    }
    const src = `/img/manaSymbols/${name}.svg`
    const image = await loader.load(src)
    if (!image) continue
    const { canvas, context } = makeCanvas(200, 200)
    const { width, height } = sizeOf(image)
    const scale = Math.min(200 / width, 200 / height)
    context.drawImage(image, (200 - width * scale) / 2, (200 - height * scale) / 2, width * scale, height * scale)
    bag.add(`Symbol ${name.toUpperCase()}`, 'icons', canvas.toDataURL('image/png'),
      { code: name, group: 'Card Conjurer symbols' })
    symbols.set(name, name)
  }
  const symbol = (code: string) => {
    const name = symbolName(code)
    return name ? symbols.get(name) : undefined
  }

  // ----- Pictures for each card -----
  const frameCache = new Map<string, string>()
  const pictureCache = new Map<string, string>()
  const cards: Card[] = []
  const hasWatermark = saved.some(({ data }) => !isBlank(data.watermarkSource) && data.watermarkLeft !== 'none')
  const hasSetSymbol = saved.some(({ data }) => !isBlank(data.setSymbolSource))

  for (const { key, data } of saved) {
    report(++step, total, `Importing "${key}"`)
    const scale = RW / data.width
    const values: Record<string, string> = {}

    // The frame: all the frame pictures stacked into one.
    const frameKey = JSON.stringify(data.frames)
    let frameId = frameCache.get(frameKey)
    if (frameId === undefined) {
      const canvas = await drawFrames(data.frames, loader, RW, RH)
      const name = data.frames.find((f) => f.name && !/border cover|power\/toughness/i.test(f.name))?.name ?? 'Frame'
      frameId = isEmpty(canvas) ? '' : bag.add(name, 'frames', canvas.toDataURL('image/png'))
      frameCache.set(frameKey, frameId)
    }
    values['el-cc-frame'] = frameId

    // The art, placed exactly where you had it.
    values['el-cc-art'] = await placed(pictureCache, loader, bag, `${key} art`, 'jpeg', RW, RH, data.artSource, (context, image) => {
      const { width, height } = sizeOf(image)
      context.translate((data.artX ?? 0) * RW, (data.artY ?? 0) * RH)
      context.rotate((Number(data.artRotate) || 0) * Math.PI / 180)
      context.drawImage(image, 0, 0, width * (data.artZoom ?? 1) * scale, height * (data.artZoom ?? 1) * scale)
    })

    if (hasSetSymbol) {
      values['el-cc-set'] = await placed(pictureCache, loader, bag, `${key} set symbol`, 'png', RW, RH, data.setSymbolSource,
        (context, image) => {
          const { width, height } = sizeOf(image)
          const zoom = (data.setSymbolZoom ?? 1) * scale
          context.drawImage(image, (data.setSymbolX ?? 0) * RW, (data.setSymbolY ?? 0) * RH, width * zoom, height * zoom)
        })
    }

    if (hasWatermark) {
      const show = data.watermarkLeft !== 'none' && (data.watermarkZoom ?? 0) > 0
      values['el-cc-watermark'] = !show ? '' : await placed(pictureCache, loader, bag, `${key} watermark`, 'png', RW, RH,
        data.watermarkSource, (context, image) => {
          const { width, height } = sizeOf(image)
          const zoom = (data.watermarkZoom ?? 1) * scale
          const box = [(data.watermarkX ?? 0) * RW, (data.watermarkY ?? 0) * RH, width * zoom, height * zoom] as const
          // The watermark is either the picture itself, or a colour in its shape.
          const { canvas: shape, context: s } = makeCanvas(RW, RH)
          if (data.watermarkLeft && data.watermarkLeft !== 'default') {
            s.fillStyle = data.watermarkLeft
            s.fillRect(0, 0, RW, RH)
            s.globalCompositeOperation = 'destination-in'
          }
          s.drawImage(image, ...box)
          context.globalAlpha = data.watermarkOpacity ?? 0.4
          context.drawImage(shape, 0, 0)
        })
    }

    // The text.
    const cardName = (data.text?.title?.text ?? key).replace(/\{[^}]*\}/g, '')
    for (const textKey of textKeys) {
      const t = data.text?.[textKey]
      values[`el-cc-text-${textKey}`] = convertText(t?.text ?? '', { cardName, symbol, looseSymbols: !!t?.manaCost })
    }
    values['el-cc-artist'] = data.infoArtist ?? ''
    values['el-cc-rarity'] = data.infoRarity ?? ''
    values['el-cc-setcode'] = data.infoSet ?? ''
    values['el-cc-number'] = data.infoNumber ?? ''

    cards.push({ id: newCardId(), values })
  }

  // ----- The template -----
  const full = { x: 0, y: 0, width: W, height: H }
  const picture = (id: string, name: string, extra: Partial<ImageElement> = {}): ImageElement => ({
    ...base, ...full, id, name, type: 'image', assetId: '', fit: 'stretch', field: { name, kind: 'image' }, ...extra,
  })
  const elements: CardElement[] = [
    picture('el-cc-art', 'Art'),
    picture('el-cc-frame', 'Frame', { locked: true }),
  ]
  if (hasWatermark) elements.push(picture('el-cc-watermark', 'Watermark', { locked: true }))
  for (const key of textKeys) {
    const t = textStyle.get(key)!
    elements.push({
      ...base,
      id: `el-cc-text-${key}`,
      name: t.name || key,
      type: 'text',
      x: (t.x ?? 0) * W,
      y: (t.y ?? 0) * H,
      width: (t.width ?? 1) * W,
      height: (t.height ?? 1) * H,
      text: '',
      fontSize: Math.round(((t.size ?? 0.038) * H / PT_TO_MM) * 10) / 10,
      ...fontFor(t.font),
      align: t.align ?? 'left',
      verticalAlign: 'middle',
      fill: hexColor(t.color),
      shrinkToFit: true,
      field: { name: t.name || key, kind: 'text' },
    })
  }
  if (hasSetSymbol) elements.push(picture('el-cc-set', 'Set Symbol', { locked: true }))
  // Information Card Conjurer printed at the bottom. Kept as hidden fields,
  // so it's in the Cards table (and the spreadsheet export) without being drawn.
  const info: [string, string][] = [['artist', 'Artist'], ['rarity', 'Rarity'], ['setcode', 'Set'], ['number', 'Number']]
  for (const [id, name] of info) {
    if (!cards.some((c) => c.values[`el-cc-${id}`])) continue
    elements.push({
      ...base, id: `el-cc-${id}`, name, type: 'text', x: 4, y: H - 4, width: 30, height: 3, text: '',
      fontSize: 6, fontFamily: 'Arial', bold: false, italic: false, align: 'left', fill: '#ffffff', hidden: true,
      field: { name, kind: 'text' },
    })
  }

  // The template shows the first card, so the Design tab looks finished.
  const sample = cards[0].values
  const filled = elements.map((el): CardElement => {
    if (!el.field) return el
    if (el.type === 'text') return { ...el, text: sample[el.id] ?? '' }
    if (el.type === 'image') return { ...el, assetId: sample[el.id] ?? '' }
    return el
  })

  const missing = [...loader.failed]
  if (missing.length) {
    notes.push(`${missing.length} picture${missing.length === 1 ? '' : 's'} could not be loaded, so those cards have ` +
      'an empty spot instead. You can pick a new picture for them in the Cards tab:\n' +
      missing.slice(0, 15).map((src) => '  • ' + shorten(src)).join('\n') +
      (missing.length > 15 ? `\n  …and ${missing.length - 15} more` : ''))
  }
  notes.unshift(`Imported ${cards.length} card${cards.length === 1 ? '' : 's'} with ${frameCache.size} different ` +
    `frame${frameCache.size === 1 ? '' : 's'}.`)

  return {
    project: {
      template: { version: TEMPLATE_VERSION, name: projectName, background: '#000000', landscape: landscape || undefined,
        elements: filled },
      cards,
    },
    assets: bag.added,
    notes,
  }
}

function shorten(src: string) {
  if (src.startsWith('data:')) return 'a picture stored in the file'
  // Show the real link, not the proxy service wrapped around it.
  const link = candidateUrls(src)[0] ?? src
  return link.length > 90 ? link.slice(0, 87) + '…' : link
}

// Draws one picture (art, set symbol, watermark) onto a card-sized sheet,
// exactly where Card Conjurer put it, and adds it to the library. Returns the
// new asset's id, or '' if there's no picture.
async function placed(cache: Map<string, string>, loader: PictureLoader, bag: AssetBag, name: string,
  format: 'png' | 'jpeg', width: number, height: number, src: string | undefined,
  draw: (context: CanvasRenderingContext2D, image: HTMLImageElement) => void): Promise<string> {
  if (isBlank(src)) return ''
  const image = await loader.load(src!)
  if (!image) return ''
  const { canvas, context } = makeCanvas(width, height)
  // Art goes under the frame, so a plain black background is fine there,
  // and makes the file much smaller (JPEG has no see-through parts anyway).
  if (format === 'jpeg') {
    context.fillStyle = '#000000'
    context.fillRect(0, 0, width, height)
  }
  context.save()
  draw(context, image)
  context.restore()
  const data = format === 'jpeg' ? canvas.toDataURL('image/jpeg', 0.9) : canvas.toDataURL('image/png')
  let id = cache.get(data)
  if (id === undefined) {
    id = format === 'png' && isEmpty(canvas) ? '' : bag.add(name, format === 'jpeg' ? 'art' : 'uploads', data)
    cache.set(data, id)
  }
  return id
}

// Stacks a card's frame pictures the way Card Conjurer does: the last one in
// the list at the bottom, each one cut to its masks (like "right half") and
// drawn into its box.
export async function drawFrames(frames: LegacyFrame[], loader: PictureLoader, width: number, height: number) {
  const { canvas, context } = makeCanvas(width, height)
  const { canvas: layer, context: l } = makeCanvas(width, height)
  for (const item of [...frames].reverse()) {
    const image = await loader.load(item.src)
    if (!image) continue
    const b = item.bounds ?? {}
    // Start with the whole card, keep only the parts inside every mask...
    l.globalCompositeOperation = 'source-over'
    l.clearRect(0, 0, width, height)
    l.fillStyle = '#000000'
    l.fillRect(0, 0, width, height)
    l.globalCompositeOperation = 'source-in'
    for (const mask of item.masks ?? []) {
      const maskImage = await loader.load(mask.src)
      if (maskImage) l.drawImage(maskImage, 0, 0, width, height)
    }
    // ...then fill what's left with the frame picture.
    l.drawImage(image, Math.round((b.x ?? 0) * width), Math.round((b.y ?? 0) * height),
      Math.round((b.width ?? 1) * width), Math.round((b.height ?? 1) * height))
    if (item.colorOverlayCheck && item.colorOverlay) {
      l.fillStyle = item.colorOverlay
      l.fillRect(0, 0, width, height)
    }
    context.globalCompositeOperation = item.erase ? 'destination-out' : (item.mode ?? 'source-over')
    context.globalAlpha = item.opacity === 0 ? 0 : (item.opacity ?? 100) / 100 || 1
    context.drawImage(layer, 0, 0)
  }
  return canvas
}
