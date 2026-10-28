import type { Template } from '../editor/types'

// One card made from the template. It only stores the values of the
// template's fields, keyed by the id of the field's element. Everything else
// (layout, colours, frames) comes from the template, which is why changing
// the template changes every card at once.
export type Card = {
  id: string
  values: Record<string, string>
}

// Everything you work on together: one template and the cards made from it.
export type Project = {
  template: Template
  cards: Card[]
}
