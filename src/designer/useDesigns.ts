import { useEffect, useState } from 'react'
import { useHistory } from '../editor/history'
import { loadDesigns, saveDesigns } from './storage'
import type { AssetDesign } from './types'

// All your designs, with undo/redo. App calls this (rather than the designer
// screen itself) so nothing is lost when you switch to another tab and back.
export function useDesigns() {
  const history = useHistory<AssetDesign[]>(() => [])
  const [loaded, setLoaded] = useState(false)
  const { reset, present } = history

  // Load once at start. `reset` replaces the empty list without making an
  // undo step, so you can't "undo" the loading.
  useEffect(() => {
    loadDesigns().then((designs) => {
      reset(designs)
      setLoaded(true)
    })
  }, [reset])

  // Save after every change (but not before loading, or we'd wipe the store).
  useEffect(() => {
    if (loaded) saveDesigns(present)
  }, [present, loaded])

  return { ...history, loaded }
}

export type DesignsHistory = ReturnType<typeof useDesigns>
