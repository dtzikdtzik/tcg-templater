import { parseTemplate, TEMPLATE_VERSION } from '../editor/storage'
import type { Asset } from '../library/types'
import { iconsInText } from '../render/icons'
import { parseGame } from '../game/defaults'
import { parseTable } from '../table/model'
import type { Project } from './types'

// The project (template + cards) is autosaved in localStorage. Earlier
// versions saved only the template, under a different key; we still read that.
const PROJECT_KEY = 'tcg-templater:project'
const OLD_TEMPLATE_KEY = 'tcg-templater:template'

export type LoadedProject = { project: Project; assets: Asset[] }

export function loadSavedProject(): LoadedProject | null {
  try {
    const text = localStorage.getItem(PROJECT_KEY) ?? localStorage.getItem(OLD_TEMPLATE_KEY)
    return text ? parseProject(text) : null
  } catch {
    return null
  }
}

export function saveProject(project: Project): boolean {
  try {
    localStorage.setItem(PROJECT_KEY, JSON.stringify(project))
    return true
  } catch {
    return false
  }
}

// Reads a project file, or an older template-only file (which gets no cards).
export function parseProject(text: string): LoadedProject {
  const data = JSON.parse(text)
  if (data && typeof data === 'object' && data.template && Array.isArray(data.cards)) {
    const { template, assets } = parseTemplate(JSON.stringify(data.template))
    // Rules, keywords and notes are only in files saved after they were added.
    const extras = {
      rules: Array.isArray(data.rules) ? data.rules : undefined,
      glossary: Array.isArray(data.glossary) ? data.glossary : undefined,
      notes: Array.isArray(data.notes) ? data.notes : undefined,
      table: parseTable(data.table),
      game: parseGame(data.game),
    }
    return { project: { template, cards: data.cards, ...extras }, assets: [...assets, ...(data.assets ?? [])] }
  }
  const { template, assets } = parseTemplate(text)
  return { project: { template, cards: [] }, assets }
}

// Saves the project as a .json file, including the uploaded pictures that the
// template, any card or the rules use (as pictures, or as icons in text), so
// the file works on another computer.
export function downloadProject(project: Project, library: Map<string, Asset>) {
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
  const assets = [...used].map((id) => library.get(id)).filter((a) => a && !a.builtIn)
  const { template, cards, rules, glossary, notes, table, game } = project
  const file = { version: TEMPLATE_VERSION, template, cards, rules, glossary, notes, table, game, assets }
  downloadBlob(new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }),
    `${project.template.name || 'project'}.tcg.json`)
}

// Hands a file to the browser's normal download.
export function downloadBlob(blob: Blob, filename: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
