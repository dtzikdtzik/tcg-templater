import type { AssetCredit } from './types'

// Most built-in samples were drawn for this app. The exceptions are listed
// here, by asset id, so the Credits list shows where they really came from.
//
// The Naturalist art is cropped from Ernst Haeckel's "Kunstformen der Natur"
// (Art Forms in Nature), printed 1899-1904. Haeckel died in 1919, so the
// plates are public domain in the US (published before 1931) and in the EU
// and UK (artist died over 70 years ago). The scans come from Wikimedia
// Commons, which marks each one as public domain; the page links are kept so
// you can check again.

function haeckel(plate: string, file: string): AssetCredit {
  return {
    author: 'Ernst Haeckel',
    sourceUrl: `https://commons.wikimedia.org/wiki/File:${file}`,
    license: 'public-domain',
    note: `Kunstformen der Natur (1904), plate ${plate}; cropped`,
  }
}

export const SAMPLE_CREDITS: Record<string, AssetCredit> = {
  'builtin:art/naturalist/hummingbirds': haeckel('99, Trochilidae', 'Haeckel_Trochilidae.jpg'),
  'builtin:art/naturalist/tree-frogs': haeckel('68, Batrachia', 'Haeckel_Batrachia.jpg'),
  'builtin:art/naturalist/bats': haeckel('67, Chiroptera', 'Haeckel_Chiroptera.jpg'),
  'builtin:art/naturalist/octopus': haeckel('54, Gamochonia', 'Haeckel_Gamochonia.jpg'),
  'builtin:art/naturalist/pitcher-plants': haeckel('62, Nepenthaceae', 'Haeckel_Nepenthaceae.jpg'),
  'builtin:art/naturalist/mushrooms': haeckel('63, Basimycetes', 'Haeckel_Basimycetes.jpg'),
  'builtin:art/naturalist/sea-anemones': haeckel('49, Actiniae', 'Haeckel_Actiniae.jpg'),
  'builtin:art/naturalist/tortoises': haeckel('89, Chelonia', 'Haeckel_Chelonia.jpg'),
  'builtin:art/naturalist/ammonites': haeckel('44, Ammonitida', 'Haeckel_Ammonitida.jpg'),
  'builtin:art/naturalist/lizards': haeckel('79, Lacertilia', 'Haeckel_Lacertilia.jpg'),
}
