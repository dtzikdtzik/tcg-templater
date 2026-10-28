import { createContext, useContext } from 'react'
import type { Asset } from './types'

// A React "context" makes a value available to every component inside it,
// without passing it down through each layer as a prop. Card elements deep in
// the canvas use it to look up the picture for their asset id.
export const AssetsContext = createContext<Map<string, Asset>>(new Map())

export function useAsset(id: string): Asset | undefined {
  return useContext(AssetsContext).get(id)
}
