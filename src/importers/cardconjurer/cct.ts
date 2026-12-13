// Reads a cardconjurer.com template file (.cct).
//
// The file is made of "chunks", an old and simple way to pack different kinds
// of data into one file (the same idea as the IFF and RIFF formats). Each
// chunk starts with 8 bytes:
//   - a 4-letter name saying what it holds, like "JSON"
//   - its length in bytes, as a 32-bit number
// then the data itself, plus one padding byte if the length is odd.
//
// A .cct file is one "FORM" chunk (a list of chunks) holding:
//   1. "VERS": the format's version, as text
//   2. "JSON": the template itself (name, default card, frames, fonts...)
//   3. a "FORM" of "KTBF" chunks: the template's pictures and fonts. Each is
//      a key (how the template refers to it), a file type, and the file bytes.
//
// Older templates were plain JSON files, so we accept those too.

export type CctAsset = { key: string; type: string; bytes: Uint8Array }

export type CctTemplate = {
  name?: string
  context?: Record<string, unknown>
  card?: unknown
  // Pictures the template carries inside it, by key. The template's layers
  // point at them as "templateasset:<key>".
  assets: Map<string, Blob>
}

type Chunk =
  | { id: 'FORM'; chunks: Chunk[] }
  | { id: 'KTBF'; asset: CctAsset }
  | { id: string; text: string }

function readChunk(bytes: Uint8Array, start: number): { chunk: Chunk; end: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const id = String.fromCharCode(...bytes.subarray(start, start + 4))
  const length = view.getInt32(start + 4)
  const contentStart = start + 8
  const content = bytes.subarray(contentStart, contentStart + length)
  if (content.length !== length) throw new Error('The template file is cut short.')
  const end = contentStart + length + (length % 2)

  if (id === 'FORM') {
    const chunks: Chunk[] = []
    for (let at = 0; at < content.length; ) {
      const { chunk, end: next } = readChunk(content, at)
      chunks.push(chunk)
      at = next
    }
    return { chunk: { id, chunks }, end }
  }
  if (id === 'KTBF') {
    const cv = new DataView(content.buffer, content.byteOffset, content.byteLength)
    const keyLength = cv.getInt32(0)
    const key = new TextDecoder().decode(content.subarray(4, 4 + keyLength))
    const typeLength = cv.getInt32(4 + keyLength)
    const type = new TextDecoder().decode(content.subarray(8 + keyLength, 8 + keyLength + typeLength))
    return { chunk: { id, asset: { key, type, bytes: content.slice(8 + keyLength + typeLength) } }, end }
  }
  return { chunk: { id, text: new TextDecoder().decode(content) }, end }
}

export function parseCct(bytes: Uint8Array): CctTemplate {
  const head = String.fromCharCode(...bytes.subarray(0, 4))
  if (head !== 'FORM') {
    // An old-style template: plain JSON.
    const json = JSON.parse(new TextDecoder().decode(bytes))
    return { ...json, assets: new Map() }
  }
  const { chunk } = readChunk(bytes, 0)
  if (!('chunks' in chunk)) throw new Error('This is not a Card Conjurer template.')
  let template: CctTemplate = { assets: new Map() }
  for (const part of chunk.chunks) {
    if (part.id === 'JSON' && 'text' in part) template = { ...JSON.parse(part.text), assets: template.assets }
    if ('chunks' in part) {
      for (const item of part.chunks) {
        if ('asset' in item) {
          const { key, type, bytes: data } = item.asset
          template.assets.set(key, new Blob([data as BlobPart], { type }))
        }
      }
    }
  }
  return template
}
