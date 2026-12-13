import { CARD_HEIGHT_MM, CARD_WIDTH_MM } from '../editor/card'
import { newId } from '../editor/elements'
import type { AssetDesign } from './types'

// Starting points for a new design: a name, a size, and a library section.
export type Preset = {
  label: string
  category: AssetDesign['category']
  width: number
  height: number
  background: string
}

export const PRESETS: Preset[] = [
  { label: 'Icon (10 × 10 mm)', category: 'icons', width: 10, height: 10, background: '' },
  { label: 'Badge (20 × 20 mm)', category: 'icons', width: 20, height: 20, background: '' },
  { label: 'Banner (50 × 8 mm)', category: 'icons', width: 50, height: 8, background: '' },
  { label: `Frame (whole card)`, category: 'frames', width: CARD_WIDTH_MM, height: CARD_HEIGHT_MM, background: '' },
]

export function newDesignId(): string {
  return 'design-' + Math.random().toString(36).slice(2, 10)
}

export function createDesign(preset: Preset, existing: AssetDesign[]): AssetDesign {
  const kind = preset.category === 'frames' ? 'Frame' : 'Icon'
  const count = existing.filter((d) => d.category === preset.category).length + 1
  return {
    id: newDesignId(),
    name: `My ${kind.toLowerCase()} ${count}`,
    category: preset.category,
    width: preset.width,
    height: preset.height,
    background: preset.background,
    elements: [],
    unsaved: true,
  }
}

// A copy with new ids everywhere, so it doesn't share anything with the original.
export function copyDesign(design: AssetDesign): AssetDesign {
  return {
    ...design,
    id: newDesignId(),
    name: `${design.name} copy`,
    elements: design.elements.map((el) => ({ ...el, id: newId() })),
    unsaved: true,
  }
}
