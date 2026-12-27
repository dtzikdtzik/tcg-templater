import type { Asset } from '../library/types'
import { iconsInText } from '../render/icons'
import type { Project } from './types'

// Every picture the project uses: on the template, chosen on a card, or
// written into text as an icon (on cards, in the rulebook and glossary).
// Used when saving a file (to pack the pictures in) and for the Credits list.
export function usedAssetIds(project: Project, library: Map<string, Asset>): Set<string> {
  const used = new Set<string>()
  for (const el of project.template.elements) {
    if (el.type === 'image') {
      used.add(el.assetId)
      for (const card of project.cards) used.add(card.values[el.id] ?? '')
    }
    if (el.type === 'text') {
      const texts = [el.text, ...project.cards.map((card) => card.values[el.id] ?? '')]
      for (const text of texts) iconsInText(text, library).forEach((id) => used.add(id))
    }
  }
  const rulesTexts = [...(project.rules ?? []), ...(project.glossary ?? [])].map((r) => r.text)
  for (const text of rulesTexts) iconsInText(text, library).forEach((id) => used.add(id))
  used.delete('')
  return used
}
