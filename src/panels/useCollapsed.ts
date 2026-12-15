import { useCallback, useState } from 'react'

// Remembers which asset library headings are folded shut, so the library
// looks the same after a reload. Stored as a list of keys in localStorage.
const STORAGE_KEY = 'tcg-templater:collapsed-asset-groups'

function load(): Set<string> {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return new Set(Array.isArray(list) ? list.filter((k) => typeof k === 'string') : [])
  } catch {
    return new Set()
  }
}

function save(keys: Set<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...keys]))
  } catch {
    // Storage full or blocked: folding still works, it just isn't remembered.
  }
}

export type Collapsed = {
  isCollapsed: (key: string) => boolean
  toggle: (key: string) => void
  // Fold (true) or unfold (false) many headings at once.
  setAll: (keys: string[], collapsed: boolean) => void
}

export function useCollapsed(): Collapsed {
  const [keys, setKeys] = useState(load)

  const update = useCallback((change: (next: Set<string>) => void) => {
    setKeys((prev) => {
      const next = new Set(prev)
      change(next)
      save(next)
      return next
    })
  }, [])

  return {
    isCollapsed: (key) => keys.has(key),
    toggle: (key) => update((next) => (next.has(key) ? next.delete(key) : next.add(key))),
    setAll: (list, collapsed) => update((next) => list.forEach((k) => (collapsed ? next.add(k) : next.delete(k)))),
  }
}
