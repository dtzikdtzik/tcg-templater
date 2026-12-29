import { SAMPLE_CREDITS } from './sampleCredits'
import type { Asset, AssetCategory } from './types'

// `import.meta.glob` is a Vite feature: it finds every file matching the
// pattern at build time and gives us each file's URL. Adding a sample asset is
// as simple as dropping an .svg or .png into one of the samples/ folders.
// The `**` also finds files one folder deeper: samples/icons/gilded/sun.svg
// is the "Sun" icon in the Gilded Arcana style.
const files = import.meta.glob('./samples/**/*.{svg,png,jpg,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

// The display names of the style folders. Files straight in a category
// folder (like samples/icons/flame.svg) are in the "Basic" group.
const STYLES: Record<string, string> = {
  gilded: 'Gilded Arcana',
  'ember-tide': 'Ember & Tide',
  neon: 'Neon Circuit',
  ink: 'Ink & Woodcut',
  storybook: 'Storybook Pastel',
  gazette: 'Gazette',
  comic: 'Comic',
  anime: 'Cozy Anime',
  cartoon: 'Cartoon',
  minimal: 'Minimalist',
  naturalist: 'Naturalist',
}

// The order groups are listed in: Basic first, then the styles above.
export const GROUP_ORDER = ['Basic', ...Object.values(STYLES)]

export const BUILT_IN_ASSETS: Asset[] = Object.entries(files).map(([path, url]) => {
  // "./samples/icons/cost-badge.svg"   -> folder "icons", no style
  // "./samples/icons/gilded/sun.svg"   -> folder "icons", style "gilded"
  const [, , folder, ...rest] = path.split('/')
  const file = rest.pop()!
  const style = rest[0]
  const base = file.replace(/\.\w+$/, '')
  const id = style ? `builtin:${folder}/${style}/${base}` : `builtin:${folder}/${base}`
  return {
    id,
    name: titleCase(base),
    category: folder as AssetCategory,
    src: url,
    builtIn: true,
    group: style ? (STYLES[style] ?? titleCase(style)) : 'Basic',
    // Most samples were drawn for this app, so they are yours to use. The
    // few that weren't (like the public domain Naturalist art) say so.
    credit: SAMPLE_CREDITS[id] ?? { author: 'TCG Templater samples', license: 'own' },
  }
})

function titleCase(name: string) {
  return name.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

// Splits pictures by art style ("Basic", "Gilded Arcana", ...), in display
// order. Pictures without a group (your uploads) come first, named ''.
export function groupAssets(assets: Asset[]): [string, Asset[]][] {
  const groups = new Map<string, Asset[]>()
  for (const asset of assets) {
    const name = asset.group ?? ''
    groups.set(name, [...(groups.get(name) ?? []), asset])
  }
  const order = (name: string) => (name === '' ? -1 : GROUP_ORDER.indexOf(name) + 1 || GROUP_ORDER.length + 1)
  return [...groups].sort(([a], [b]) => order(a) - order(b))
}
