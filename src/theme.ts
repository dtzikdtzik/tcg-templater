import { useLayoutEffect, useState } from 'react'

// The app's looks. Each one is a set of colours, fonts and a few shape
// rules in index.css and App.css, switched on by `data-theme` on <html>.
export const THEMES = [
  { id: 'gallery', name: 'Gallery' },
  { id: 'riso', name: 'Riso Print' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']

const STORAGE_KEY = 'tcg-templater:theme'

function savedTheme(): ThemeId {
  const saved = localStorage.getItem(STORAGE_KEY)
  return THEMES.some((t) => t.id === saved) ? (saved as ThemeId) : 'gallery'
}

// The chosen theme, remembered in this browser (it's a preference, not part
// of the project, so it isn't saved in project files).
export function useTheme() {
  const [theme, setTheme] = useState<ThemeId>(savedTheme)
  // A layout effect runs before the browser paints, so a saved Riso choice
  // doesn't flash up as Gallery first.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(STORAGE_KEY, theme)
  }, [theme])
  return [theme, setTheme] as const
}
