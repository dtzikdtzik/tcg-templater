import { useCallback, useState } from 'react'

// Undo/redo works by keeping snapshots: every change saves the old version
// in `past`. Undo moves one snapshot from `past` back to `present`, and the
// replaced present goes to `future` so it can be redone.
type History<T> = {
  past: T[]
  present: T
  future: T[]
  // Lets rapid edits to the same thing (like typing into a box) count as one step.
  lastKey?: string
  lastAt?: number
}

const MAX_STEPS = 100
const MERGE_WINDOW_MS = 1000

export function useHistory<T>(initial: () => T) {
  const [history, setHistory] = useState<History<T>>(() => ({ past: [], present: initial(), future: [] }))

  // Apply a change. If `mergeKey` matches the previous change and it was very
  // recent, the two are merged into a single undo step.
  const change = useCallback((update: (current: T) => T, mergeKey?: string) => {
    setHistory((h) => {
      const next = update(h.present)
      if (next === h.present) return h
      const now = Date.now()
      if (mergeKey && mergeKey === h.lastKey && h.lastAt && now - h.lastAt < MERGE_WINDOW_MS) {
        return { ...h, present: next, lastAt: now }
      }
      return {
        past: [...h.past, h.present].slice(-MAX_STEPS),
        present: next,
        future: [],
        lastKey: mergeKey,
        lastAt: now,
      }
    })
  }, [])

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h
      return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] }
    })
  }, [])

  const redo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h
      return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) }
    })
  }, [])

  // Replace everything and forget the undo steps, e.g. once saved data loads.
  const reset = useCallback((value: T) => setHistory({ past: [], present: value, future: [] }), [])

  return {
    present: history.present,
    reset,
    change,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  }
}
