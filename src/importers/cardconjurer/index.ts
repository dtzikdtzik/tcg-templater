import type { Asset } from '../../library/types'
import type { Project } from '../../project/types'
import { type CctTemplate, parseCct } from './cct'
import { importLegacy, isLegacyFile, type LegacySavedCard } from './legacy'
import { importModern, isModernCard, type ModernCard } from './modern'

// Imports cards made with Card Conjurer. There are two quite different
// Card Conjurers, so there are two importers:
//   - legacy.ts: the Magic card maker (cardconjurer.app and copies people run
//     themselves). Its "saved cards" download is a .cardconjurer file.
//   - modern.ts: the newer general card maker at cardconjurer.com. It saves
//     one card per .json file, and templates as .cct files.
// This file looks at what you picked and hands it to the right one.

export type ImportOptions = {
  // Your asset library, so pictures you already have aren't added twice.
  existing: Asset[]
  // Called as the import goes along, for a progress bar.
  onProgress?: (done: number, total: number, label: string) => void
}

export type ImportResult = {
  project: Project
  // New pictures for the asset library.
  assets: Asset[]
  // Things worth telling you about how it went.
  notes: string[]
}

export const IMPORT_FILE_TYPES = '.cardconjurer,.json,.cct,application/json'

export async function importCardConjurer(files: File[], options: ImportOptions): Promise<ImportResult> {
  const legacy: { name: string; cards: LegacySavedCard[] }[] = []
  const modern: { name: string; card: ModernCard }[] = []
  let template: CctTemplate | null = null
  const skipped: string[] = []

  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (/\.cct$/i.test(file.name) || String.fromCharCode(...bytes.subarray(0, 4)) === 'FORM') {
      template = parseCct(bytes)
      continue
    }
    let data: unknown
    try {
      data = JSON.parse(new TextDecoder().decode(bytes))
    } catch {
      skipped.push(file.name)
      continue
    }
    if (isLegacyFile(data)) legacy.push({ name: file.name, cards: data })
    else if (isModernCard(data)) modern.push({ name: file.name, card: data })
    else if (data && typeof data === 'object' && 'context' in data && 'card' in data) {
      template = { ...(data as object), assets: new Map() }
    } else skipped.push(file.name)
  }

  let result: ImportResult
  if (legacy.length > 0) {
    result = await importLegacy(legacy, options)
    if (modern.length || template) {
      result.notes.push('Files from cardconjurer.com were left out: import those separately.')
    }
  } else if (modern.length > 0 || template) {
    result = await importModern(modern, template, options)
  } else {
    throw new Error("These don't look like Card Conjurer files. Pick a .cardconjurer file (from \"Download all " +
      'saved cards"), or .json cards and .cct templates from cardconjurer.com.')
  }
  if (skipped.length) result.notes.push(`Not Card Conjurer files, so skipped: ${skipped.join(', ')}`)
  return result
}
