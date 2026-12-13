import { useEffect, useState } from 'react'

// Konva can only draw a picture once the browser has loaded it.
// Pictures that have finished loading, by their src. Shared by every element,
// so an icon used fifty times in text is only loaded once.
const loaded = new Map<string, HTMLImageElement>()
const loading = new Map<string, Promise<void>>()

// Starts loading the pictures an element needs (its own picture, or all the
// icons in its text) and returns the ones that are ready, by asset id. When another one finishes
// loading, the component is drawn again.
export function useImages(pictures: { id: string; src: string }[]): Map<string, HTMLImageElement> {
  const [, setVersion] = useState(0)
  // `key` is the same text as long as the pictures are the same, so the
  // effect below only runs again when they really change.
  const key = pictures.map((p) => p.src).join('\n')

  useEffect(() => {
    let active = true
    for (const src of key.split('\n')) {
      if (!src || loaded.has(src)) continue
      if (!loading.has(src)) {
        const img = new window.Image()
        img.src = src
        loading.set(src, img.decode().then(() => void loaded.set(src, img), () => {}))
      }
      loading.get(src)!.then(() => active && setVersion((v) => v + 1))
    }
    return () => {
      active = false
    }
  }, [key])

  const images = new Map<string, HTMLImageElement>()
  for (const { id, src } of pictures) {
    const img = loaded.get(src)
    if (img) images.set(id, img)
  }
  return images
}
