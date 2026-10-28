import { useEffect, useState } from 'react'

// Konva can only draw an image once the browser has loaded it. This hook
// starts loading `src` and returns the loaded image (or undefined until then).
export function useImage(src: string): HTMLImageElement | undefined {
  const [image, setImage] = useState<HTMLImageElement>()

  useEffect(() => {
    if (!src) return
    const img = new window.Image()
    img.onload = () => setImage(img)
    img.src = src
    return () => {
      img.onload = null
    }
  }, [src])

  return src ? image : undefined
}
