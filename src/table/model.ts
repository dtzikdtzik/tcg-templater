import type { PlayState } from '../game/types'
import type { Card } from '../project/types'

// The data side of the Table tab: plain types and functions, no React.
//
// Everything on the table is measured in millimetres, like the card itself,
// so a card on the table is exactly as big as the printed card compared to
// the zones around it.

// A named area of the table, like "Battlefield" or "Hand", drawn as a
// coloured rectangle. Zones are only a guide for your eyes: you can drop
// cards anywhere.
export type TableZone = {
  id: string
  name: string
  // Top-left corner and size, in mm.
  x: number
  y: number
  width: number
  height: number
  color: string
}

// One physical copy of a card. A deck with "Goblin × 3" has three copies,
// each with its own id, so they can be in different places at once.
// `deckId` remembers which deck the copy belongs to, so resetting that deck
// can gather it back from anywhere on the table.
export type CardCopy = { id: string; cardId: string; deckId: string }

// A copy lying on the table. `x` and `y` are its centre, which makes turning
// it sideways (tapping) simple: it turns around its middle.
export type TablePiece = CardCopy & {
  x: number
  y: number
  faceDown: boolean
  tapped: boolean
  // Only used while a game is running (see game/engine.ts): who played the
  // card, and how its stats were changed, by stat id. `temp` changes go away
  // at the end of the turn.
  owner?: number
  mods?: Record<string, number>
  temp?: Record<string, number>
  // The turn it was played on, so it can't attack straight away.
  playedOn?: number
}

// A deck: a list of which cards go in it and how many of each, plus the pile
// of copies that sits on the table. The last copy in `pile` is the top card.
//
// A deck with an empty list is still useful: it's simply a place to stack
// cards, like a discard pile. `faceUp` shows the top card of such piles.
export type TableDeck = {
  id: string
  name: string
  list: { cardId: string; count: number }[]
  // Centre of the pile, in mm.
  x: number
  y: number
  faceUp: boolean
  pile: CardCopy[]
}

// Everything on the table. It's stored in the project, so it's saved with
// your file and Undo works on it, just like on cards and the template.
export type TableState = {
  zones: TableZone[]
  decks: TableDeck[]
  // Cards lying on the table. Later ones are drawn on top.
  pieces: TablePiece[]
  // Cards in your hand, left to right.
  hand: CardCopy[]
  // While a game runs with more than one player, `hand` is the hand of the
  // player whose turn it is. The others wait here, by player number, and
  // swap in when their turn comes (like passing the table around).
  otherHands?: Record<number, CardCopy[]>
  // The game being played, if one was started (see game/engine.ts).
  play?: PlayState
}

export const ZONE_COLORS = ['#2f6f4f', '#2b5c8a', '#8a3b2b', '#7a5a1e', '#5b3f7a', '#3d4a52']

export function newTableId(prefix: string): string {
  return `${prefix}-` + Math.random().toString(36).slice(2, 10)
}

// The table you get the first time you open the tab: one deck with one copy
// of every card, an empty discard pile, and a play area between them.
export function starterTable(cards: Card[], card: { width: number; height: number }): TableState {
  const gap = 20
  const deck = makeDeck('Deck', card.width / 2 + gap, card.height / 2 + gap,
    cards.map((c) => ({ cardId: c.id, count: 1 })))
  const playX = card.width + gap * 2
  const play: TableZone = {
    id: newTableId('zone'), name: 'Play area', x: playX, y: gap,
    width: card.width * 5 + gap * 4, height: card.height * 2 + gap, color: ZONE_COLORS[0],
  }
  const discard = makeDeck('Discard', play.x + play.width + gap + card.width / 2, card.height / 2 + gap, [])
  discard.faceUp = true
  return { zones: [play], decks: [rebuildPile(deck), discard], pieces: [], hand: [] }
}

export function makeDeck(name: string, x: number, y: number, list: TableDeck['list']): TableDeck {
  return { id: newTableId('deck'), name, list, x, y, faceUp: false, pile: [] }
}

// A fresh, shuffled pile with the number of copies the deck's list asks for.
export function rebuildPile(deck: TableDeck): TableDeck {
  const pile: CardCopy[] = []
  for (const { cardId, count } of deck.list) {
    for (let i = 0; i < count; i++) pile.push({ id: newTableId('copy'), cardId, deckId: deck.id })
  }
  return { ...deck, pile: shuffled(pile) }
}

// The Fisher–Yates shuffle: walk from the end, swapping each item with a
// random one at or before it. Every order is equally likely, which isn't
// true of the popular shortcut `list.sort(() => Math.random() - 0.5)`.
export function shuffled<T>(list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// Puts a deck back to the start: every copy of it, wherever it is (on the
// table, in your hand, in another pile), goes away, and a new shuffled pile
// is made from the list. Copies that belong to *other* decks are left alone,
// even if they were lying in this deck's pile.
export function resetDeck(table: TableState, deckId: string): TableState {
  const mine = (c: CardCopy) => c.deckId === deckId
  return {
    ...table,
    pieces: table.pieces.filter((p) => !mine(p)),
    hand: table.hand.filter((c) => !mine(c)),
    otherHands: mapHands(table.otherHands, (h) => h.filter((c) => !mine(c))),
    decks: table.decks.map((d) => {
      const kept = { ...d, pile: d.pile.filter((c) => !mine(c)) }
      if (d.id !== deckId) return kept
      // Copies of other decks that were sitting in this pile stay at the bottom.
      const rebuilt = rebuildPile(d)
      return { ...rebuilt, pile: [...kept.pile, ...rebuilt.pile] }
    }),
  }
}

export function resetAll(table: TableState): TableState {
  const empty = { ...table, pieces: [], hand: [], otherHands: undefined, decks: table.decks.map((d) => ({ ...d, pile: [] })) }
  return { ...empty, decks: empty.decks.map(rebuildPile) }
}

// Has the list been changed since the pile was made? Compares how many
// copies of each card the deck owns (wherever they are) with the list.
export function listChanged(table: TableState, deck: TableDeck): boolean {
  const want = new Map<string, number>()
  for (const { cardId, count } of deck.list) want.set(cardId, (want.get(cardId) ?? 0) + count)
  const have = new Map<string, number>()
  for (const copy of allCopies(table)) {
    if (copy.deckId === deck.id) have.set(copy.cardId, (have.get(copy.cardId) ?? 0) + 1)
  }
  if (want.size !== have.size) return true
  for (const [cardId, count] of want) if (have.get(cardId) !== count) return true
  return false
}

export function allCopies(table: TableState): CardCopy[] {
  return [...table.pieces, ...table.hand, ...Object.values(table.otherHands ?? {}).flat(),
    ...table.decks.flatMap((d) => d.pile)]
}

// Changes every waiting hand the same way.
function mapHands(hands: TableState['otherHands'], change: (hand: CardCopy[]) => CardCopy[]): TableState['otherHands'] {
  if (!hands) return hands
  return Object.fromEntries(Object.entries(hands).map(([player, hand]) => [player, change(hand)]))
}

// Where a dragged card can come from, and where it can be dropped.
export type CardSource =
  | { kind: 'piece'; id: string }
  | { kind: 'hand'; id: string }
  | { kind: 'pileTop'; deckId: string }

export type CardTarget =
  | { kind: 'table'; x: number; y: number }
  | { kind: 'hand'; index: number }
  | { kind: 'pile'; deckId: string }

// Takes a card out of where it is now. Returns the copy (plus how it was
// lying, if it was on the table) and the table without it.
function take(table: TableState, from: CardSource): { copy: CardCopy; piece?: TablePiece; rest: TableState } | null {
  if (from.kind === 'piece') {
    const piece = table.pieces.find((p) => p.id === from.id)
    if (!piece) return null
    const { x: _x, y: _y, faceDown: _f, tapped: _t, owner: _o, mods: _m, temp: _e, playedOn: _p, ...copy } = piece
    return { copy, piece, rest: { ...table, pieces: table.pieces.filter((p) => p !== piece) } }
  }
  if (from.kind === 'hand') {
    const copy = table.hand.find((c) => c.id === from.id)
    if (!copy) return null
    return { copy, rest: { ...table, hand: table.hand.filter((c) => c !== copy) } }
  }
  const deck = table.decks.find((d) => d.id === from.deckId)
  const copy = deck?.pile[deck.pile.length - 1]
  if (!deck || !copy) return null
  return {
    copy,
    rest: { ...table, decks: table.decks.map((d) => (d === deck ? { ...d, pile: d.pile.slice(0, -1) } : d)) },
  }
}

// Moves one card from anywhere to anywhere. Everything you do with cards on
// the table (drawing, playing, discarding...) is one of these moves.
export function moveCard(table: TableState, from: CardSource, to: CardTarget): TableState {
  const taken = take(table, from)
  if (!taken) return table
  const { copy, piece, rest } = taken
  if (to.kind === 'table') {
    // Cards from your hand land face up; cards taken off a pile keep the
    // pile's side up; a card moved on the table stays as it was.
    const faceDown = from.kind === 'pileTop' ? !table.decks.find((d) => d.id === from.deckId)?.faceUp : false
    // A card that was already on the table keeps everything about it.
    const placed: TablePiece = piece ? { ...piece, x: to.x, y: to.y }
      : { ...copy, x: to.x, y: to.y, faceDown, tapped: false }
    // Added at the end, so it's drawn on top of everything else.
    return { ...rest, pieces: [...rest.pieces, placed] }
  }
  if (to.kind === 'hand') {
    const hand = [...rest.hand]
    hand.splice(Math.max(0, Math.min(to.index, hand.length)), 0, copy)
    return { ...rest, hand }
  }
  return {
    ...rest,
    decks: rest.decks.map((d) => (d.id === to.deckId ? { ...d, pile: [...d.pile, copy] } : d)),
  }
}

export function draw(table: TableState, deckId: string): TableState {
  return moveCard(table, { kind: 'pileTop', deckId }, { kind: 'hand', index: table.hand.length })
}

export function changePiece(table: TableState, id: string, patch: Partial<TablePiece>): TableState {
  return { ...table, pieces: table.pieces.map((p) => (p.id === id ? { ...p, ...patch } : p)) }
}

export function changeDeck(table: TableState, id: string, patch: Partial<TableDeck>): TableState {
  return { ...table, decks: table.decks.map((d) => (d.id === id ? { ...d, ...patch } : d)) }
}

export function changeZone(table: TableState, id: string, patch: Partial<TableZone>): TableState {
  return { ...table, zones: table.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)) }
}

// Removes a deck and every copy of it, wherever it is.
export function removeDeck(table: TableState, deckId: string): TableState {
  const gone = resetDeck(table, deckId)
  return { ...gone, decks: gone.decks.filter((d) => d.id !== deckId) }
}

// Cards can be deleted from the project while copies of them are on the
// table. This drops those copies, so the table never points at a card that
// isn't there.
export function withoutMissingCards(table: TableState, cards: Card[]): TableState {
  const known = new Set(cards.map((c) => c.id))
  const ok = (c: CardCopy) => known.has(c.cardId)
  if (allCopies(table).every(ok) && table.decks.every((d) => d.list.every((e) => known.has(e.cardId)))) return table
  return {
    ...table,
    pieces: table.pieces.filter(ok),
    hand: table.hand.filter(ok),
    otherHands: mapHands(table.otherHands, (h) => h.filter(ok)),
    decks: table.decks.map((d) => ({ ...d, pile: d.pile.filter(ok), list: d.list.filter((e) => known.has(e.cardId)) })),
  }
}

// Reads a table from a saved file, keeping only what looks right, so an
// odd or older file can't break the tab.
export function parseTable(data: unknown): TableState | undefined {
  if (!data || typeof data !== 'object') return undefined
  const t = data as Partial<TableState>
  if (!Array.isArray(t.zones) || !Array.isArray(t.decks) || !Array.isArray(t.pieces) || !Array.isArray(t.hand)) {
    return undefined
  }
  const otherHands = t.otherHands && typeof t.otherHands === 'object' ? t.otherHands : undefined
  const play = t.play && typeof t.play === 'object' && Array.isArray(t.play.resources) && Array.isArray(t.play.queue)
    ? t.play : undefined
  return { zones: t.zones, decks: t.decks, pieces: t.pieces, hand: t.hand, otherHands, play }
}
