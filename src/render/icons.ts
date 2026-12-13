import type { CardElement } from '../editor/types'
import type { Asset } from '../library/types'
import { type IconFinder, parseInline } from './textLayout'

// Icons inside text: typing {Flame} in a text box draws the "Flame" picture
// from the asset library right there in the line, like the mana and tap
// symbols on real cards.
//
// Inside the brackets you can write any of these (checked in this order):
//   1. an asset's short code, like {R} (set with the # button in the library)
//   2. an asset's id, like {asset-k3j9x2ab} (what the icon picker uses when
//      two assets share a name)
//   3. an asset's name, like {Flame} or {cost badge}. Capitals, spaces and
//      dashes don't matter, so {Cost-Badge} and {costbadge} work too.

// "Cost Badge" -> "costbadge", so small differences in typing don't matter.
function simplify(name: string) {
  return name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

// When two assets have the same name, icons win over uploads, uploads win
// over frames, and frames over sample art.
const CATEGORY_ORDER = ['icons', 'uploads', 'frames', 'art']

// Building the lookup tables takes a moment, and the same library is used
// for every text box, so each library gets its finder built only once.
// A WeakMap forgets the finder when the library itself is thrown away.
const finders = new WeakMap<Map<string, Asset>, IconFinder>()

export function iconFinder(assets: Map<string, Asset>): IconFinder {
  let finder = finders.get(assets)
  if (finder) return finder

  const byCode = new Map<string, string>()
  const byName = new Map<string, string>()
  const sorted = [...assets.values()].sort(
    (a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category),
  )
  for (const asset of sorted) {
    // Codes ignore capitals too, so ALL CAPITALS text still finds them.
    const code = asset.code?.trim().toLowerCase()
    if (code && !byCode.has(code)) byCode.set(code, asset.id)
    const name = simplify(asset.name)
    if (name && !byName.has(name)) byName.set(name, asset.id)
  }

  finder = (text) => {
    const name = text.trim()
    return byCode.get(name.toLowerCase()) ?? (assets.has(name) ? name : undefined) ?? byName.get(simplify(name))
  }
  finders.set(assets, finder)
  return finder
}

// What to type to get this asset: its short code if it has one, otherwise its
// name, or its id if the name would find a different asset.
export function iconToken(asset: Asset, assets: Map<string, Asset>) {
  const find = iconFinder(assets)
  const name = asset.name.replace(/[{}]/g, '').trim()
  const choice = [asset.code, name].find((t) => t && find(t) === asset.id) ?? asset.id
  return `{${choice}}`
}

// The asset ids of the icons written in some text.
export function iconsInText(text: string, assets: Map<string, Asset>): string[] {
  return parseInline(text, iconFinder(assets)).flatMap((run) => (run.icon ? [run.icon] : []))
}

// Every picture an element needs before it can be drawn.
export function assetIdsFor(el: CardElement, assets: Map<string, Asset>): string[] {
  if (el.type === 'image') return el.assetId ? [el.assetId] : []
  if (el.type === 'text') return [...new Set(iconsInText(el.text, assets))]
  return []
}
