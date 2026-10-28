import type { Asset } from '../library/types'
import { newAssetId } from '../library/storage'
import type { Template } from './types'

export const TEMPLATE_VERSION = 2

// What loading a template gives back: the template, plus any pictures that
// came with it and need adding to the asset library.
export type LoadedTemplate = { template: Template; assets: Asset[] }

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
