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
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return THEMES.some((t) => t.id === saved) ? (saved as ThemeId) : 'gallery'
  } catch {
    // Storage blocked (some private-browsing modes): use the default look.
    return 'gallery'
  }
}

// The chosen theme, remembered in this browser (it's a preference, not part
// of the project, so it isn't saved in project files).
export function useTheme() {
  const [theme, setTheme] = useState<ThemeId>(savedTheme)
  // A layout effect runs before the browser paints, so a saved Riso choice
  // doesn't flash up as Gallery first.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch {
      // Storage full or blocked: the theme still switches, it just isn't remembered.
    }
  }, [theme])
  return [theme, setTheme] as const
}
