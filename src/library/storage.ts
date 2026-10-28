import { get, set } from 'idb-keyval'
import type { Asset } from './types'

// Uploaded images can be large, too large for localStorage (about 5 MB).
// So the library lives in IndexedDB, the browser's bigger built-in database.
// The small idb-keyval library makes it as easy to use as localStorage, except
// that reading and writing are *asynchronous*: they return a Promise, and we
// `await` the result.
const LIBRARY_KEY = 'tcg-templater:assets'

export async function loadLibrary(): Promise<Asset[]> {
  return (await get<Asset[]>(LIBRARY_KEY)) ?? []
}

export async function saveLibrary(assets: Asset[]): Promise<void> {
  await set(LIBRARY_KEY, assets)
}

export function newAssetId(): string {
  return 'asset-' + Math.random().toString(36).slice(2, 10)
}

// Reads an image file into an upload asset.
export function readAssetFile(file: File): Promise<Asset> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () =>
      resolve({
        id: newAssetId(),
        name: file.name.replace(/\.\w+$/, ''),
        category: 'uploads',
        src: reader.result as string,
        builtIn: false,
      })
    reader.readAsDataURL(file)
  })
}

// Loads a picture just to find out its width and height in pixels.
export function measureImage(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new window.Image()
    img.onload = () => resolve({ width: img.naturalWidth || 100, height: img.naturalHeight || 100 })
    img.onerror = () => reject(new Error('Could not read that image.'))
    img.src = src
  })
}

export const IMAGE_TYPES = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml'

export function isImageFile(file: File) {
  return file.type.startsWith('image/')
}
