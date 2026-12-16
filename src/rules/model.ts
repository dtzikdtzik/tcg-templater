import type { Template } from '../editor/types'
import { cardTitle, fieldElements } from '../project/cards'
import type { Card, Keyword, Note, NoteTarget, Project, RuleSection } from '../project/types'
import { parseInline, stripInline } from '../render/textLayout'

// The data side of the Rules tab: no React in here, just functions that look
// things up in a project or make new pieces of it.

export function newId(prefix: string): string {
  return `${prefix}-` + Math.random().toString(36).slice(2, 10)
}

// A starting point for a new rulebook: the chapters most card games have.
export function outlineSections(): RuleSection[] {
  const outline: [string, string][] = [
    ['Overview', 'What the game is about, how many players, and how long a game takes.'],
    ['Components', '- Each player brings a deck of N cards.\n- Anything else you need: counters, dice...'],
    ['Setup', '1. Shuffle your deck.\n2. Draw a starting hand of N cards.\n3. Decide who goes first.'],
    ['Turn structure', '1. **Start:** ready your cards and draw a card.\n2. **Main:** play cards.\n3. **Combat:** ...\n4. **End:** ...'],
    ['Card types', '## Creatures\nWhat they do.\n\n## Spells\nWhat they do.'],
    ['Winning the game', 'How a player wins, and what happens on a tie.'],
  ]
  return outline.map(([title, text]) => ({ id: newId('rule'), title, text }))
}

// ----- Keywords -----

// Characters that count as part of a word, in any language.
const WORD = '[\\p{L}\\p{N}]'

// Escapes characters that mean something special in a regular expression,
// so a keyword like "+1/+1" is searched for literally.
function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// One "regular expression" that finds every keyword's name as a whole word,
// ignoring capitals. Longer names go first, so "First Strike" wins over
// "Strike". Returns null when there are no keywords.
export function keywordPattern(glossary: Keyword[]): RegExp | null {
  const names = glossary.map((k) => k.name.trim()).filter(Boolean).sort((a, b) => b.length - a.length)
  if (names.length === 0) return null
  return new RegExp(`(?<!${WORD})(${names.map(escapeRegExp).join('|')})(?!${WORD})`, 'giu')
}

// Finds the keyword for a piece of text that the pattern matched.
export function keywordNamed(glossary: Keyword[], name: string): Keyword | undefined {
  const wanted = name.trim().toLowerCase()
  return glossary.find((k) => k.name.trim().toLowerCase() === wanted)
}

// The keywords that appear in some text, each once.
export function keywordsIn(text: string, glossary: Keyword[]): Keyword[] {
  const pattern = keywordPattern(glossary)
  if (!pattern) return []
  const found = new Set<Keyword>()
  for (const match of stripInline(text).matchAll(pattern)) {
    const keyword = keywordNamed(glossary, match[1])
    if (keyword) found.add(keyword)
  }
  return [...found]
}

// All the text written on a card, from its text and number fields.
export function cardText(template: Template, card: Card): string {
  return fieldElements(template)
    .filter((el) => el.type === 'text')
    .map((el) => card.values[el.id] ?? '')
    .join('\n')
}

// Which cards use each keyword, by keyword id.
export function keywordUsage(template: Template, cards: Card[], glossary: Keyword[]): Map<string, Card[]> {
  const usage = new Map<string, Card[]>(glossary.map((k) => [k.id, []]))
  for (const card of cards) {
    for (const keyword of keywordsIn(cardText(template, card), glossary)) usage.get(keyword.id)?.push(card)
  }
  return usage
}

// Words or phrases written in **bold** on cards that aren't keywords yet,
// most used first. Bold text on cards is very often a keyword.
export function suggestedKeywords(template: Template, cards: Card[], glossary: Keyword[]) {
  const counts = new Map<string, { name: string; count: number }>()
  for (const card of cards) {
    const seen = new Set<string>()
    for (const run of parseInline(cardText(template, card))) {
      // "Flying." and "Flying," are the same keyword.
      const name = run.text.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
      const key = name.toLowerCase()
      if (!run.bold || !name || name.length > 30 || seen.has(key) || keywordNamed(glossary, name)) continue
      seen.add(key)
      counts.set(key, { name: counts.get(key)?.name ?? name, count: (counts.get(key)?.count ?? 0) + 1 })
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

// ----- Notes -----

// Tags offered for every note. You can add your own as well.
export const STARTER_TAGS = ['balance', 'wording', 'art', 'playtest', 'idea']

// Every tag used so far, starter tags first.
export function allTags(notes: Note[]): string[] {
  return [...new Set([...STARTER_TAGS, ...notes.flatMap((n) => n.tags)])]
}

// A short, readable name for what a note is about, like "Card: Goblin King".
// Returns null if that thing has since been deleted.
export function targetLabel(target: NoteTarget, project: Project): string | null {
  const { template, cards } = project
  switch (target.kind) {
    case 'card': {
      const index = cards.findIndex((c) => c.id === target.id)
      return index === -1 ? null : `Card: ${cardTitle(template, cards[index], index)}`
    }
    case 'element': {
      const el = template.elements.find((e) => e.id === target.id)
      return el ? `Template: ${el.field?.name ?? el.name}` : null
    }
    case 'rule': {
      const section = project.rules?.find((s) => s.id === target.id)
      return section ? `Rules: ${section.title || 'Untitled'}` : null
    }
    case 'keyword': {
      const keyword = project.glossary?.find((k) => k.id === target.id)
      return keyword ? `Keyword: ${keyword.name || 'Untitled'}` : null
    }
  }
}

export function notesAbout(notes: Note[], target: NoteTarget): Note[] {
  return notes.filter((n) => n.about?.kind === target.kind && n.about.id === target.id)
}

// ----- Export -----

// The whole rulebook as one Markdown file, which most writing apps can open.
export function rulebookMarkdown(project: Project): string {
  const name = project.template.name || 'My game'
  const parts = [`# ${name}: rules`]
  for (const section of project.rules ?? []) {
    // Headings inside a section go two levels down ("#" becomes "###"), under the section's "##".
    parts.push(`## ${section.title}\n\n${section.text.replace(/^(#{1,3}) /gm, '##$1 ')}`)
  }
  const glossary = [...(project.glossary ?? [])].sort((a, b) => a.name.localeCompare(b.name))
  if (glossary.length > 0) {
    parts.push(`## Keywords\n\n${glossary.map((k) => `- **${k.name}**: ${k.text}`).join('\n')}`)
  }
  return parts.join('\n\n') + '\n'
}
