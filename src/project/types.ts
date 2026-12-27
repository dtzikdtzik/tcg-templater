import type { Template } from '../editor/types'
import type { GameSetup } from '../game/types'
import type { TableState } from '../table/model'

// One card made from the template. It only stores the values of the
// template's fields, keyed by the id of the field's element. Everything else
// (layout, colours, frames) comes from the template, which is why changing
// the template changes every card at once.
export type Card = {
  id: string
  values: Record<string, string>
}

// Everything you work on together: one template, the cards made from it,
// the game's rulebook, keyword glossary and design notes, and the Table tab's
// layout (zones, decks and where every card lies).
//
// The last three are optional ("?") because files saved before they
// existed don't have them. Code that reads them writes `project.rules ?? []`.
export type Project = {
  template: Template
  cards: Card[]
  rules?: RuleSection[]
  glossary?: Keyword[]
  notes?: Note[]
  table?: TableState
  // How the game is played, for the Game tab and the Table (game/types.ts).
  game?: GameSetup
}

// One chapter of the rulebook, like "Setup" or "Turn structure". The text is
// written in a small version of Markdown (see rules/RichText.tsx).
export type RuleSection = {
  id: string
  title: string
  text: string
}

// A keyword in the glossary, like "Flying", with its reminder text. Wherever
// the name appears in the rules or on cards, the app can link to it.
export type Keyword = {
  id: string
  name: string
  text: string
}

// A quick design note, like "Goblin King feels too strong at 3 cost".
export type Note = {
  id: string
  text: string
  tags: string[]
  done: boolean
  // When it was written, in milliseconds since 1970 (what Date.now() gives).
  created: number
  // What the note is about, if anything: a card, a template element, a rules
  // section or a keyword.
  about?: NoteTarget
}

export type NoteTarget = { kind: 'card' | 'element' | 'rule' | 'keyword'; id: string }
