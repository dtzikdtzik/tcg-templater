import type { Asset } from '../library/types'
import { newAssetId } from '../library/storage'
import type { Template } from './types'

export const TEMPLATE_VERSION = 2

// The browser's localStorage keeps small amounts of text per website, even
// after the tab is closed. We save the current template there automatically.
// (Pictures live separately in the asset library, so templates stay small.)
const STORAGE_KEY = 'tcg-templater:template'

// What loading a template gives back: the template, plus any pictures that
// came with it and need adding to the asset library.
export type LoadedTemplate = { template: Template; assets: Asset[] }

export function loadSavedTemplate(): LoadedTemplate | null {
  try {
    const text = localStorage.getItem(STORAGE_KEY)
    return text ? parseTemplate(text) : null
  } catch {
    return null
  }
}

export function saveTemplate(template: Template): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(template))
    return true
  } catch {
    return false
  }
}

// Turns text from a file (or storage) back into a template. Template files
// carry their uploaded pictures in an extra `assets` list.
export function parseTemplate(text: string): LoadedTemplate {
  const data = JSON.parse(text)
  if (typeof data !== 'object' || data === null || !Array.isArray(data.elements)) {
    throw new Error('This file is not a TCG Templater template.')
  }
  const { assets = [], ...template } = data
  return upgrade(template, assets)
}

// Brings templates saved by older versions of the app up to date.
function upgrade(template: Template, assets: Asset[]): LoadedTemplate {
  if ((template.version ?? 1) < 2) {
    // Version 1 stored each image's picture inside the element as `src`.
    // Now pictures live in the asset library, and elements point at them by id.
    template.elements = template.elements.map((el) => {
      const old = el as typeof el & { src?: string }
      if (old.type !== 'image' || old.src === undefined) return el
      const { src, ...rest } = old
      if (!src) return { ...rest, assetId: '', fit: 'stretch' }
      const asset: Asset = { id: newAssetId(), name: el.name, category: 'uploads', src, builtIn: false }
      assets = [...assets, asset]
      // Version 1 always stretched pictures to the box, so keep that look.
      return { ...rest, assetId: asset.id, fit: 'stretch' }
    })
  }
  return { template: { ...template, version: TEMPLATE_VERSION }, assets }
}

// Saves the template as a .json file through the browser's normal download.
// Uploaded pictures it uses are included, so the file works on another computer.
export function downloadTemplate(template: Template, library: Map<string, Asset>) {
  const used = new Set(template.elements.map((el) => (el.type === 'image' ? el.assetId : '')))
  const assets = [...used].map((id) => library.get(id)).filter((a) => a && !a.builtIn)
  const blob = new Blob([JSON.stringify({ ...template, assets }, null, 2)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `${template.name || 'template'}.template.json`
  link.click()
  URL.revokeObjectURL(link.href)
}

// Opens the browser's file picker and resolves with the chosen files.
export function pickFiles(accept: string, multiple = false): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.multiple = multiple
    input.onchange = () => resolve([...(input.files ?? [])])
    input.click()
  })
}
