import type { CardElement, Template } from '../editor/types'
import type { Asset } from '../library/types'
import { stripInline } from '../render/textLayout'
import type { Card } from './types'

export function newCardId(): string {
  return 'card-' + Math.random().toString(36).slice(2, 10)
}

export function fieldElements(template: Template): CardElement[] {
  return template.elements.filter((el) => el.field)
}

// What a field element currently shows: its text, or its picture's asset id.
export function sampleValue(el: CardElement): string {
  if (el.type === 'text') return el.text
  if (el.type === 'image') return el.assetId
  return ''
}

// A new card starts out with the template's sample values filled in.
export function createCard(template: Template): Card {
  const values: Record<string, string> = {}
  for (const el of fieldElements(template)) values[el.id] = sampleValue(el)
  return { id: newCardId(), values }
}

// The heart of it: a card is drawn by taking the template and swapping in
// the card's values. A field the card has no value for (say, one added to the
// template later) is left empty rather than showing the sample.
export function applyCard(template: Template, card: Card): Template {
  return {
    ...template,
    elements: template.elements.map((el) => {
      if (!el.field) return el
      const value = card.values[el.id] ?? ''
      if (el.type === 'text') return { ...el, text: value }
      if (el.type === 'image') return { ...el, assetId: value }
      return el
    }),
  }
}

// A short label for a card in lists and file names: its first text field.
export function cardTitle(template: Template, card: Card, index: number): string {
  const first = fieldElements(template).find((el) => el.type === 'text' && el.field?.kind === 'text')
  const value = first ? stripInline(card.values[first.id] ?? '').trim() : ''
  return value || `Card ${index + 1}`
}

// ----- Spreadsheet (CSV) export and import -----

const ID_COLUMN = 'card id'

// One header row with the field names, then one row per card. Pictures are
// written by their library name, which is easier to edit than an id.
export function cardsToRows(template: Template, cards: Card[], assets: Map<string, Asset>): string[][] {
  const fields = fieldElements(template)
  const header = [ID_COLUMN, ...fields.map((el) => el.field!.name)]
  const rows = cards.map((card) => [
    card.id,
    ...fields.map((el) => {
      const value = card.values[el.id] ?? ''
      return el.type === 'image' ? (assets.get(value)?.name ?? '') : value
    }),
  ])
  return [header, ...rows]
}

export type ImportResult = { cards: Card[]; updated: number; added: number; warnings: string[] }

// Reads rows back in. A row whose card id matches an existing card updates
// it; any other row becomes a new card. Cards missing from the sheet are kept.
export function rowsToCards(rows: string[][], template: Template, cards: Card[], assets: Asset[]): ImportResult {
  const [header = [], ...body] = rows
  const fields = fieldElements(template)
  const warnings: string[] = []

  // Match each column to a field by name (ignoring upper/lower case).
  const columns = header.map((name) => {
    const key = name.trim().toLowerCase()
    if (key === ID_COLUMN) return 'id'
    const el = fields.find((f) => f.field!.name.toLowerCase() === key)
    if (!el && key) warnings.push(`Column “${name}” doesn't match any field, so it was skipped.`)
    return el
  })

  const byName = new Map(assets.map((a) => [a.name.toLowerCase(), a.id]))
  const known = new Set(assets.map((a) => a.id))
  const result = [...cards]
  let updated = 0
  let added = 0

  for (const row of body) {
    const id = row[columns.indexOf('id')]?.trim()
    const index = id ? result.findIndex((c) => c.id === id) : -1
    const card = index >= 0 ? { ...result[index], values: { ...result[index].values } } : createCard(template)
    columns.forEach((el, col) => {
      if (!el || el === 'id') return
      let value = row[col] ?? ''
      if (el.type === 'image' && value) {
        const assetId = known.has(value) ? value : byName.get(value.trim().toLowerCase())
        if (!assetId) warnings.push(`No picture called “${value}” in the library.`)
        value = assetId ?? ''
      }
      card.values[el.id] = value
    })
    if (index >= 0) {
      result[index] = card
      updated++
    } else {
      result.push(card)
      added++
    }
  }
  return { cards: result, updated, added, warnings: [...new Set(warnings)] }
}
