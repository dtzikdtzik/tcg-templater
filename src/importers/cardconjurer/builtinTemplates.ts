// Pictures and symbols of cardconjurer.com's free templates, saved with this app.
//
// A card made from one of the site's own templates (like "Angular") doesn't
// carry the template's pictures: it only says which template it used, and
// the pictures live on cardconjurer.com, which doesn't let other apps download
// them. So we keep copies here, in symbols/ and templates/. These templates
// are shared under the Creative Commons Attribution 4.0 license (CC BY 4.0),
// which allows that as long as we say where they came from: see the
// README.md files in those folders.

// Every SVG file in symbols/, as text. Vite reads them in when the app is built.
const FILES = import.meta.glob('./symbols/**/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

// Each symbol's address on cardconjurer.com, and the names you can write it
// with in text: {skull}, {black} and {b} all mean the same symbol.
const SYMBOL_NAMES: Record<string, string[]> = {
  'custom/11-20-22/symbol/black.svg': ['skull', 'black', 'b'],
  'custom/11-20-22/symbol/blue.svg': ['water', 'blue', 'u'],
  'custom/11-20-22/symbol/gray.svg': ['metal', 'gray', 'c'],
  'custom/11-20-22/symbol/green.svg': ['plant', 'green', 'g'],
  'custom/11-20-22/symbol/purple.svg': ['mystic', 'purple', 'p'],
  'custom/11-20-22/symbol/red.svg': ['fire', 'red', 'r'],
  'custom/11-20-22/symbol/white.svg': ['sun', 'white', 'w'],
  'custom/11-20-22/symbol/yellow.svg': ['lightning', 'yellow', 'y'],
  'custom/11-20-22/symbol/0.svg': ['0'],
  'custom/11-20-22/symbol/1.svg': ['1'],
  'custom/11-20-22/symbol/2.svg': ['2'],
  'custom/11-20-22/symbol/3.svg': ['3'],
  'custom/11-20-22/symbol/4.svg': ['4'],
  'custom/11-20-22/symbol/5.svg': ['5'],
  'custom/11-20-22/symbol/6.svg': ['6'],
  'custom/11-20-22/symbol/7.svg': ['7'],
  'custom/11-20-22/symbol/8.svg': ['8'],
  'custom/11-20-22/symbol/9.svg': ['9'],
  'custom/11-20-22/symbol/10.svg': ['10'],
  'custom/11-20-22/symbol/11.svg': ['11'],
  'custom/11-20-22/symbol/12.svg': ['12'],
  'custom/11-20-22/symbol/13.svg': ['13'],
  'custom/11-20-22/symbol/14.svg': ['14'],
  'custom/11-20-22/symbol/15.svg': ['15'],
  'custom/11-20-22/symbol/16.svg': ['16'],
  'custom/11-20-22/symbol/17.svg': ['17'],
  'custom/11-20-22/symbol/18.svg': ['18'],
  'custom/11-20-22/symbol/19.svg': ['19'],
  'custom/11-20-22/symbol/20.svg': ['20'],
  'custom/11-20-22/symbol/cw.svg': ['cw', 'clockwise', 'turn', 't'],
  'custom/11-20-22/symbol/ccw.svg': ['ccw', 'counterclockwise', 'unturn', 'un'],
  'general/icon/palette.svg': ['artist', 'palette'],
  'general/icon/camera.svg': ['photo', 'camera'],
}

const ANGULAR = Object.keys(SYMBOL_NAMES).filter((src) => src.startsWith('custom/11-20-22/'))
const TALL_ARCHAIC = ['general/icon/palette.svg', 'general/icon/camera.svg']

// Which symbols each of the site's templates has, by the template's address.
const TEMPLATE_SYMBOLS: Record<string, string[]> = {
  'custom/11-20-22/angular.cct': ANGULAR,
  'custom/enchantedInk/highFantasy001.cct': ANGULAR,
  'custom/12-18-22/tallArchaic.cct': TALL_ARCHAIC,
}

// The templates' frames, stat boxes and masks. Unlike the symbols, these are
// big, so Vite only gives us their address, and they're downloaded from the
// app's own website when an import needs them.
const PICTURES = import.meta.glob('./templates/**/*.{png,svg}', { query: '?url', import: 'default', eager: true }) as
  Record<string, string>

// Where each cardconjurer.com folder's pictures are kept here.
const PICTURE_FOLDERS: Record<string, string> = {
  'custom/11-20-22/': './templates/angular/',
  'general/': './templates/general/',
}

// Our copy of a picture or symbol, as an address the app can load, or
// undefined if we don't have one.
export function bundledFile(src: string): string | undefined {
  src = src.replace(/^.*card-assets\//, '')
  if (SYMBOL_NAMES[src]) {
    const folder = src.startsWith('general/') ? 'general' : 'angular'
    const svg = FILES[`./symbols/${folder}/${src.split('/').pop()}`]
    if (svg) return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  }
  for (const [prefix, folder] of Object.entries(PICTURE_FOLDERS)) {
    if (src.startsWith(prefix)) {
      const url = PICTURES[folder + src.slice(prefix.length)]
      if (url) return url
    }
  }
  return undefined
}

// The symbols of one of the site's templates, in the same shape a template
// file lists them, or [] for templates we don't know.
export function builtInSymbols(templateAddress: string | undefined): { src: string; name: string[] }[] {
  const srcs = TEMPLATE_SYMBOLS[(templateAddress ?? '').replace(/^.*card-assets\//, '')] ?? []
  return srcs.map((src) => ({ src, name: SYMBOL_NAMES[src] }))
}
