import { PT_TO_MM } from '../../editor/card'
import { TEMPLATE_VERSION } from '../../editor/storage'
import type { CardElement, ImageElement, ImageFit, TextElement } from '../../editor/types'
import { newCardId } from '../../project/cards'
import type { Card } from '../../project/types'
import type { CctTemplate } from './cct'
import type { ImportOptions, ImportResult } from './index'
import { builtInSymbols } from './builtinTemplates'
import { AssetBag, makeCanvas, PictureLoader, sizeOf } from './pictures'
import { codesIn, convertText } from './textCodes'

// Importer for the newer, general-purpose Card Conjurer (cardconjurer.com).
//
// There, "Save JSON" gives one card as a .json file, and "Save As Template"
// gives a .cct file (see cct.ts). A card is a tree of layers, much like this
// app's elements:
//   { type: "group", name: "Card", children: [
//       { type: "image", name: "Art", src: "...", x, y, width, height, ... },
//       { type: "text", name: "Title", text: "...", font, size, color, ... } ] }
// Sizes are in pixels (a card is usually 1500 × 2100).
//
// Several cards made from the same template are combined: a layer that looks
// the same on every card becomes a fixed part of the template, and a layer
// that changes from card to card becomes a field.

export const CARD_CONJURER_COM_FILES = 'https://cardconjurer.com/assets/card-assets/'

type Bounds = { x?: number; y?: number; width?: number; height?: number; type?: string }

export type ModernLayer = {
  type: string
  name?: string
  tags?: string[]
  x?: number
  y?: number
  width?: number
  height?: number
  z?: number
  rotation?: number
  opacity?: number
  hidden?: boolean
  visible?: boolean
  children?: ModernLayer[]
  // Images
  src?: string
  bounds?: Bounds
  filters?: { type: string; color?: string }[]
  // Cut-outs, like "only the right half" or "only the title bar". A picture
  // shows where any normal mask is, and only inside every "intersect" mask.
  masks?: { src: string; name?: string; blendMode?: string }[]
  // Text
  text?: string
  font?: string
  size?: number
  color?: string
  align?: 'left' | 'center' | 'right'
  verticalAlign?: 'top' | 'center' | 'bottom'
  oneLine?: boolean
  outlineWidth?: number
  outlineColor?: string
  lineHeightScale?: number
}

export type ModernCard = {
  name?: string
  width: number
  height: number
  dependencies?: { template?: { type?: string; value?: string } }
  data: ModernLayer
}

export function isModernCard(data: unknown): data is ModernCard {
  const card = data as ModernCard
  return !!card && typeof card === 'object' && typeof card.width === 'number' && !!card.data &&
    typeof card.data.type === 'string'
}

// One drawable layer, with its position worked out and a key that says
// "the same layer" across different cards, like "Card/Text/Title#0".
type Flat = { key: string; layer: ModernLayer; x: number; y: number }

function flatten(layer: ModernLayer, path: string, dx: number, dy: number, out: Flat[], counts: Map<string, number>) {
  if (layer.hidden || layer.visible === false) return
  if (layer.type === 'group') {
    // Card Conjurer draws a group's children by their z value (lowest first).
    const children = (layer.children ?? []).map((child, i) => ({ child, i }))
      .sort((a, b) => (a.child.z ?? 0) - (b.child.z ?? 0) || a.i - b.i)
    for (const { child } of children) {
      flatten(child, `${path}/${layer.name ?? ''}`, dx + (layer.x ?? 0), dy + (layer.y ?? 0), out, counts)
    }
    return
  }
  const base = `${path}/${layer.name ?? layer.type}`
  const n = counts.get(base) ?? 0
  counts.set(base, n + 1)
  out.push({ key: `${base}#${n}`, layer, x: dx, y: dy })
}

// What makes a layer look different from one card to the next.
function content(flat: Flat | undefined) {
  if (!flat) return ''
  return flat.layer.type === 'text' ? `text:${flat.layer.text ?? ''}` : `image:${flat.layer.src ?? ''}`
}

const FONTS: Record<string, string> = {
  montserrat: 'Verdana', quango: 'Trebuchet MS', belerenb: 'Georgia', mplantin: 'Palatino Linotype',
}

const base = { rotation: 0, hidden: false, locked: false }

export async function importModern(cards: { name: string; card: ModernCard }[], template: CctTemplate | null,
  options: ImportOptions): Promise<ImportResult> {
  const notes: string[] = []
  const report = options.onProgress ?? (() => {})
  // A template on its own: import it with its example card.
  if (cards.length === 0 && template && isModernCard(template.card)) {
    cards = [{ name: template.name ?? 'Template', card: template.card }]
    notes.push('Imported the template with its example card.')
  }
  if (cards.length === 0) throw new Error('There are no cards to import.')

  const first = cards[0].card
  const landscape = first.width > first.height
  const W = landscape ? 88 : 63
  const H = landscape ? 63 : 88
  const mm = W / first.width
  const projectName = template?.name || cards.map((c) => c.name.replace(/\.json$/i, '')).join(' + ')
  const bag = new AssetBag(options.existing, `Card Conjurer: ${projectName}`)
  const loader = new PictureLoader(template?.assets, CARD_CONJURER_COM_FILES)

  // Lay every card out flat, then line the layers up across cards.
  const flats = cards.map(({ card }) => {
    const out: Flat[] = []
    flatten(card.data, '', 0, 0, out, new Map())
    return new Map(out.map((f) => [f.key, f]))
  })
  const order: string[] = []
  for (const flat of flats) for (const key of flat.keys()) if (!order.includes(key)) order.push(key)
  const differs = (key: string) => flats.some((f) => content(f.get(key)) !== content(flats[0].get(key)))

  // Symbols the template defines for text, like {skull} or {1}. Each can
  // have several names ({skull}, {black} and {b} are one symbol); the first
  // name becomes its code in the asset library. Cards made from one of the
  // site's own templates don't come with the template file, so for those we
  // use the copies saved with this app (see builtinSymbols.ts).
  const templateSets = (template?.context?.symbolSets as { symbols?: { src: string; name: string | string[] }[] }[]) ?? []
  const symbolList = templateSets.flatMap((set) => set.symbols ?? [])
  if (symbolList.length === 0) {
    const used = new Set(cards.map(({ card }) => card.dependencies?.template?.value))
    for (const address of used) symbolList.push(...builtInSymbols(address))
  }
  const symbolSrc = new Map<string, { code: string; src: string }>()
  for (const s of symbolList) {
    const names = (Array.isArray(s.name) ? s.name : [s.name]).map((n) => n.toLowerCase())
    for (const name of names) if (!symbolSrc.has(name)) symbolSrc.set(name, { code: names[0], src: s.src })
  }
  const usedCodes = new Set(cards.flatMap(({ card }) => {
    const texts: string[] = []
    const walk = (l: ModernLayer) => { if (l.text) texts.push(l.text); l.children?.forEach(walk) }
    walk(card.data)
    return texts.flatMap((text) => codesIn(text))
  }))
  const symbols = new Map<string, string>()
  const templateFile = (cards[0].card.dependencies?.template?.value ?? '').split('/').pop()?.replace(/\.cct$/, '')
  const symbolGroup = `Card Conjurer: ${template?.name || templateFile || projectName} symbols`
  for (const code of usedCodes) {
    const found = symbolSrc.get(code)
    if (!found) continue
    const token = await bag.icon(found.code, symbolGroup, found.code, () => loader.dataUrl(found.src))
    if (token) symbols.set(code, token)
  }
  const values = { year: String(new Date().getFullYear()) }
  const toText = (layer: ModernLayer) =>
    convertText(layer.text ?? '', { symbol: (code) => symbols.get(code), values })

  // Pictures: each layer's picture, with its see-through-ness and colour
  // filter worked in, added to the library once.
  const pictureIds = new Map<string, string>()
  async function pictureFor(layer: ModernLayer): Promise<string> {
    const src = layer.src ?? ''
    if (!src) return ''
    const overlay = layer.filters?.find((f) => f.type === 'colorOverlay')?.color
    const opacity = layer.opacity ?? 1
    const masks = layer.masks ?? []
    const cacheKey = `${src}|${overlay ?? ''}|${opacity}|${JSON.stringify(masks)}`
    const known = pictureIds.get(cacheKey)
    if (known !== undefined) return known
    let data: string | null
    if (!overlay && opacity >= 1 && masks.length === 0) {
      data = await loader.dataUrl(src)
    } else {
      const image = await loader.load(src)
      data = null
      if (image) {
        const { width, height } = sizeOf(image)
        const { canvas, context } = makeCanvas(width, height)
        context.drawImage(image, 0, 0, width, height)
        if (overlay) {
          context.globalCompositeOperation = 'source-in'
          context.fillStyle = overlay
          context.fillRect(0, 0, width, height)
        }
        if (masks.length) {
          const shape = await maskShape(masks, loader, width, height)
          context.globalCompositeOperation = 'destination-in'
          context.drawImage(shape, 0, 0)
        }
        const { canvas: faded, context: f } = makeCanvas(width, height)
        f.globalAlpha = opacity
        f.drawImage(canvas, 0, 0)
        data = faded.toDataURL('image/png')
      }
    }
    const id = data ? bag.add(layer.name ?? 'Picture', /frame/i.test(layer.name ?? '') ? 'frames' : 'uploads', data) : ''
    pictureIds.set(cacheKey, id)
    return id
  }

  // ----- The template's elements -----
  const elements: CardElement[] = []
  const fieldKeys = new Map<string, string>() // layer key -> element id
  const usedNames = new Set<string>()
  let step = 0
  const total = order.length + cards.length
  for (const key of order) {
    report(++step, total, 'Building the template')
    const flat = flats.find((f) => f.has(key))!.get(key)!
    const { layer } = flat
    const id = `el-ccc-${elements.length}`
    const isField = (layer.tags ?? []).includes('editable') || differs(key)
    let name = layer.name || layer.type
    for (let n = 2; isField && usedNames.has(name); n++) name = `${layer.name} ${n}`
    usedNames.add(name)

    const element = layer.type === 'text' ? textElement(id, name, flat, mm, toText(layer))
      : layer.type === 'image' ? imageElement(id, name, flat, mm, '')
        : null
    if (!element) {
      notes.push(`Skipped the "${name}" layer: this app has nothing like a "${layer.type}" layer yet.`)
      continue
    }
    // A layer bigger than the card on every side, like Card Conjurer's
    // "Margin" picture, is the print bleed. Hidden: this app adds its own.
    if (element.x < -0.5 && element.y < -0.5 && element.x + element.width > W + 0.5 && element.y + element.height > H + 0.5) {
      element.hidden = true
    } else if (element.type === 'image') {
      element.assetId = await pictureFor(layer)
    }
    if (isField) {
      element.field = { name, kind: layer.type === 'image' ? 'image' : 'text' }
      fieldKeys.set(key, id)
    } else {
      element.locked = layer.type === 'image'
    }
    elements.push(element)
  }

  // ----- The cards -----
  const result: Card[] = []
  for (const [i, flat] of flats.entries()) {
    report(++step, total, `Importing "${cards[i].name}"`)
    const cardValues: Record<string, string> = {}
    for (const [key, id] of fieldKeys) {
      const layer = flat.get(key)?.layer
      cardValues[id] = !layer ? '' : layer.type === 'text' ? toText(layer) : await pictureFor(layer)
    }
    result.push({ id: newCardId(), values: cardValues })
  }

  const filled = elements.map((el): CardElement => {
    if (!el.field) return el
    const value = result[0]?.values[el.id] ?? ''
    if (el.type === 'text') return { ...el, text: value }
    if (el.type === 'image') return { ...el, assetId: value }
    return el
  })

  const missing = [...loader.failed]
  if (missing.length) {
    notes.push(`${missing.length} picture${missing.length === 1 ? '' : 's'} could not be loaded (Card Conjurer's own ` +
      'pictures can only be read by its own website). Those spots are left empty for you to fill in:\n' +
      missing.slice(0, 15).map((src) => '  • ' + (src.startsWith('data:') ? 'a picture stored in the file' : src)).join('\n'))
  }
  if (cards.some(({ card }) => card.dependencies?.template?.type === 'filename' || card.dependencies?.template?.type === 'id')
    && !template) {
    notes.push('These cards were made from a template. If you have its .cct file, import it together with the ' +
      'cards to bring in the pictures stored inside it.')
  }
  notes.unshift(`Imported ${result.length} card${result.length === 1 ? '' : 's'} with ${fieldKeys.size} ` +
    `field${fieldKeys.size === 1 ? '' : 's'}.`)

  return {
    project: {
      template: { version: TEMPLATE_VERSION, name: projectName, background: '#000000', landscape: landscape || undefined,
        elements: filled },
      cards: result,
    },
    assets: bag.added,
    notes,
  }
}

// Card Conjurer turns layers around their centre; this app turns them around
// their top-left corner. This finds where the top-left corner ends up.
function box(flat: Flat, x: number, y: number, width: number, height: number, mm: number) {
  const rotation = flat.layer.rotation ?? 0
  const left = (flat.x + x) * mm
  const top = (flat.y + y) * mm
  const w = width * mm
  const h = height * mm
  if (!rotation) return { x: left, y: top, width: w, height: h, rotation: 0 }
  const angle = rotation * Math.PI / 180
  const cx = left + w / 2
  const cy = top + h / 2
  return {
    x: cx + (-w / 2) * Math.cos(angle) - (-h / 2) * Math.sin(angle),
    y: cy + (-w / 2) * Math.sin(angle) + (-h / 2) * Math.cos(angle),
    width: w, height: h, rotation,
  }
}

function textElement(id: string, name: string, flat: Flat, mm: number, text: string): TextElement {
  const l = flat.layer
  const font = (l.font ?? '').toLowerCase()
  return {
    ...base,
    ...box(flat, l.x ?? 0, l.y ?? 0, l.width ?? 0, l.height ?? 0, mm),
    id, name, type: 'text', text,
    // Sizes are in pixels; points are what this app uses.
    fontSize: Math.round(((l.size ?? 40) * mm / PT_TO_MM) * 10) / 10,
    fontFamily: FONTS[font] ?? 'Georgia',
    bold: /b$|bold/.test(font),
    italic: /italic|-i$/.test(font),
    align: l.align ?? 'left',
    verticalAlign: l.verticalAlign === 'center' ? 'middle' : l.verticalAlign === 'bottom' ? 'bottom' : 'top',
    lineHeight: l.lineHeightScale,
    fill: l.color ?? '#000000',
    shadow: l.filters?.some((f) => f.type === 'shadow') || undefined,
    outlineWidth: l.outlineWidth ? l.outlineWidth * mm : undefined,
    outlineColor: l.outlineColor,
    shrinkToFit: true,
  }
}

function imageElement(id: string, name: string, flat: Flat, mm: number, assetId: string): ImageElement {
  const l = flat.layer
  // With "bounds", the picture is fitted into that box; without, it's
  // stretched over the layer's own box.
  const b = l.bounds
  const fit: ImageFit = b?.type === 'fill' ? 'cover' : b?.type === 'fit' ? 'contain' : 'stretch'
  const area = b ? box(flat, b.x ?? 0, b.y ?? 0, b.width ?? 0, b.height ?? 0, mm)
    : box(flat, l.x ?? 0, l.y ?? 0, l.width ?? 0, l.height ?? 0, mm)
  return { ...base, ...area, id, name, type: 'image', assetId, fit }
}

// Combines a layer's masks into one shape: everything any normal mask
// covers, cut down to what every "intersect" mask covers.
async function maskShape(masks: NonNullable<ModernLayer['masks']>, loader: PictureLoader, width: number, height: number) {
  const { canvas, context } = makeCanvas(width, height)
  const normal = masks.filter((m) => m.blendMode !== 'intersect')
  if (normal.length === 0) {
    context.fillStyle = '#000000'
    context.fillRect(0, 0, width, height)
  }
  for (const mask of normal) {
    const image = await loader.load(mask.src)
    if (image) context.drawImage(image, 0, 0, width, height)
  }
  context.globalCompositeOperation = 'destination-in'
  for (const mask of masks.filter((m) => m.blendMode === 'intersect')) {
    const image = await loader.load(mask.src)
    if (image) context.drawImage(image, 0, 0, width, height)
  }
  return canvas
}
