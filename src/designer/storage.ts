import { get, set } from 'idb-keyval'
import type { AssetDesign } from './types'

// Designs are kept in IndexedDB next to the asset library (see
// library/storage.ts), so they survive closing the browser.
const DESIGNS_KEY = 'tcg-templater:designs'

export async function loadDesigns(): Promise<AssetDesign[]> {
  return (await get<AssetDesign[]>(DESIGNS_KEY)) ?? []
}

export async function saveDesigns(designs: AssetDesign[]): Promise<void> {
  await set(DESIGNS_KEY, designs)
}
