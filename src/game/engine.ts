import type { Template } from '../editor/types'
import { cardTitle } from '../project/cards'
import type { Card, Keyword } from '../project/types'
import { stripInline } from '../render/textLayout'
import { cardText, keywordsIn } from '../rules/model'
import {
  type CardCopy, changePiece, moveCard, resetAll, shuffled, type TableDeck, type TablePiece, type TableState,
} from '../table/model'
import { describeEffect } from './describe'
import type { Ability, Effect, GameSetup, Job, PlayerWho, PlayState } from './types'

// The rules engine: everything the Table tab does for you while a game runs.
//
// Like table/model.ts, these are plain functions with no React: each one
// takes the table (which holds the running game in `table.play`) and gives
// back a changed copy. TableView calls them inside `changeTable`, so every
// step can be undone.

// What the engine needs to know about the project besides the table.
export type GameContext = {
  game: GameSetup
  template: Template
  cards: Card[]
  glossary: Keyword[]
}

const LOG_LENGTH = 40
const WARNING_COUNT = 4

// ----- Reading the project -----

export function cardName(ctx: GameContext, cardId: string): string {
  const index = ctx.cards.findIndex((c) => c.id === cardId)
  return index === -1 ? 'A card' : cardTitle(ctx.template, ctx.cards[index], index)
}

// A card's own abilities plus those of every keyword written on it.
export function abilitiesOf(ctx: GameContext, cardId: string): { ability: Ability; from?: string }[] {
  const own = (ctx.game.cardAbilities[cardId] ?? []).map((ability) => ({ ability }))
  const card = ctx.cards.find((c) => c.id === cardId)
  if (!card) return own
  const fromKeywords = keywordsIn(cardText(ctx.template, card), ctx.glossary)
    .flatMap((k) => (ctx.game.keywordAbilities[k.id] ?? []).map((ability) => ({ ability, from: k.name })))
  return [...own, ...fromKeywords]
}

// The number in one of a card's fields, like "3" in its cost. Anything that
// isn't a number counts as 0.
export function fieldNumber(ctx: GameContext, cardId: string, fieldId?: string): number {
  if (!fieldId) return 0
  const raw = stripInline(ctx.cards.find((c) => c.id === cardId)?.values[fieldId] ?? '')
  const match = raw.match(/-?\d+(\.\d+)?/)
  return match ? Number(match[0]) : 0
}

export function costOf(ctx: GameContext, cardId: string): number {
  return fieldNumber(ctx, cardId, ctx.game.costFieldId)
}

// A stat as it is right now: printed value plus every change on the table.
export function statValue(ctx: GameContext, piece: TablePiece, statId: string): number {
  const stat = ctx.game.stats.find((s) => s.id === statId)
  return fieldNumber(ctx, piece.cardId, stat?.fieldId) + (piece.mods?.[statId] ?? 0) + (piece.temp?.[statId] ?? 0)
}

export function playerName(ctx: GameContext, player: number): string {
  return ctx.game.players[player]?.name || `Player ${player + 1}`
}

export function resourceName(ctx: GameContext, id: string): string {
  return ctx.game.resources.find((r) => r.id === id)?.name ?? 'resource'
}

// The deck a player draws from, and where their destroyed cards go. If the
// setup doesn't say, the first face-down deck and the first face-up pile.
export function deckOf(ctx: GameContext, table: TableState, player: number): TableDeck | undefined {
  const id = ctx.game.players[player]?.deckId
  return table.decks.find((d) => d.id === id) ?? table.decks.find((d) => !d.faceUp) ?? table.decks[0]
}

export function discardOf(ctx: GameContext, table: TableState, player: number): TableDeck | undefined {
  const id = ctx.game.players[player]?.discardId
  return table.decks.find((d) => d.id === id) ?? table.decks.find((d) => d.faceUp)
}

// ----- Small helpers on the running game -----

function playOf(table: TableState): PlayState {
  if (!table.play) throw new Error('No game is running')
  return table.play
}

function withPlay(table: TableState, change: (play: PlayState) => Partial<PlayState>): TableState {
  const play = playOf(table)
  return { ...table, play: { ...play, ...change(play) } }
}

export function log(table: TableState, line: string): TableState {
  return withPlay(table, (p) => ({ log: [...p.log, line].slice(-LOG_LENGTH) }))
}

function warn(ctx: GameContext, table: TableState, line: string): TableState {
  const logged = log(table, `⚠ ${line}`)
  if (!ctx.game.warnings) return logged
  return withPlay(logged, (p) => ({ warnings: [...p.warnings, line].slice(-WARNING_COUNT) }))
}

export function dismissWarnings(table: TableState): TableState {
  return withPlay(table, () => ({ warnings: [] }))
}

// Which player numbers "you", "your opponent" or "each player" mean.
function playersFor(ctx: GameContext, who: PlayerWho, you: number): number[] {
  const count = ctx.game.players.length
  if (who === 'each') return ctx.game.players.map((_, i) => i)
  if (who === 'opponent') return count > 1 ? [(you + 1) % count] : []
  return [you]
}

export function changeResource(table: TableState, player: number, resourceId: string, change: (n: number) => number): TableState {
  return withPlay(table, (p) => ({
    resources: p.resources.map((r, i) => (i === player ? { ...r, [resourceId]: change(r[resourceId] ?? 0) } : r)),
  }))
}

// Swaps hands: the active player's hand goes to wait, and `to`'s hand comes
// into the hand tray.
function switchHand(table: TableState, from: number, to: number): TableState {
  if (from === to) return table
  const others = { ...table.otherHands, [from]: table.hand }
  const hand = others[to] ?? []
  delete others[to]
  return { ...table, hand, otherHands: others }
}

// Gives a card to a player's hand, whether it's their turn or not.
function giveCard(table: TableState, player: number, copy: CardCopy): TableState {
  if (player === playOf(table).active) return { ...table, hand: [...table.hand, copy] }
  const others = { ...table.otherHands }
  others[player] = [...(others[player] ?? []), copy]
  return { ...table, otherHands: others }
}

function drawFor(ctx: GameContext, table: TableState, player: number): TableState {
  const deck = deckOf(ctx, table, player)
  const copy = deck?.pile.at(-1)
  if (!deck || !copy) return warn(ctx, table, `${playerName(ctx, player)} can't draw: ${deck?.name ?? 'the deck'} is empty.`)
  const taken = { ...table, decks: table.decks.map((d) => (d === deck ? { ...d, pile: d.pile.slice(0, -1) } : d)) }
  return giveCard(taken, player, copy)
}

// ----- Starting, turns and phases -----

export function newPlayState(ctx: GameContext): PlayState {
  return {
    turn: 1, active: 0, phase: 0, draws: 0, plays: 0, log: [], warnings: [], queue: [],
    resources: ctx.game.players.map(() => Object.fromEntries(ctx.game.resources.map((r) => [r.id, r.start]))),
  }
}

// Starts a new game: every card back in its deck and shuffled, resources at
// their starting amounts, then each player does the setup ("draw 5"...), and
// the first player's first phase begins.
export function startGame(ctx: GameContext, table: TableState): TableState {
  let t: TableState = { ...resetAll(table), play: newPlayState(ctx) }
  t = log(t, 'New game. Every deck was shuffled.')
  const players = Math.max(1, ctx.game.players.length)
  for (let player = 0; player < players; player++) {
    t = switchHand(t, playOf(t).active, player)
    t = withPlay(t, () => ({ active: player }))
    // Setup only has effects that don't need you to pick a card.
    t = runJobs(ctx, t, ctx.game.setup.filter((e) => !needsChoice(e))
      .map((effect) => ({ effect, source: { name: 'Setup', player } })))
  }
  t = switchHand(t, playOf(t).active, 0)
  t = withPlay(t, () => ({ active: 0 }))
  return enterPhase(ctx, t, 0)
}

export function stopGame(table: TableState): TableState {
  // Waiting hands come back into the tray so no card goes missing.
  const waiting = Object.values(table.otherHands ?? {}).flat()
  return { ...table, play: undefined, otherHands: undefined, hand: [...table.hand, ...waiting] }
}

export function phaseName(ctx: GameContext, index: number): string {
  return ctx.game.phases[index]?.name ?? 'Turn'
}

function enterPhase(ctx: GameContext, table: TableState, index: number): TableState {
  const play = playOf(table)
  let t = withPlay(table, () => ({ phase: index, warnings: [] }))
  t = log(t, `${playerName(ctx, play.active)}: ${phaseName(ctx, index)}`)
  const phase = ctx.game.phases[index]
  const jobs: Job[] = (phase?.effects ?? []).map((effect) => ({ effect, source: { name: phase!.name, player: play.active } }))
  // The first phase is the start of the turn: cards with "at the start of
  // your turn" abilities go off too.
  if (index === 0) {
    for (const piece of t.pieces) {
      if (piece.owner !== undefined && piece.owner !== play.active) continue
      for (const { ability } of abilitiesOf(ctx, piece.cardId)) {
        if (ability.trigger !== 'turnStart') continue
        const source = { copyId: piece.id, name: cardName(ctx, piece.cardId), player: play.active }
        jobs.push(...ability.effects.map((effect) => ({ effect, source })))
      }
    }
  }
  return runJobs(ctx, t, jobs)
}

// The "Next phase" button. After the last phase the turn ends.
export function nextPhase(ctx: GameContext, table: TableState): TableState {
  let t = table
  const play = playOf(t)
  if (play.queue.length > 0) {
    t = log(t, 'Skipped what was still waiting for a choice.')
    t = withPlay(t, () => ({ queue: [] }))
  }
  return play.phase + 1 < ctx.game.phases.length ? enterPhase(ctx, t, play.phase + 1) : endTurn(ctx, t)
}

export function endTurn(ctx: GameContext, table: TableState): TableState {
  let t = withPlay(table, () => ({ queue: [] }))
  const play = playOf(t)
  const limit = ctx.game.handLimit
  if (limit > 0 && t.hand.length > limit) {
    t = warn(ctx, t, `${playerName(ctx, play.active)} ends the turn with ${t.hand.length} cards in hand (the limit is ${limit}).`)
  }
  // "Until end of turn" changes wear off.
  t = { ...t, pieces: t.pieces.map((p) => (p.temp ? { ...p, temp: undefined } : p)) }
  const next = (play.active + 1) % Math.max(1, ctx.game.players.length)
  t = switchHand(t, play.active, next)
  // Warnings about the turn that ended stay visible for a moment.
  const warnings = playOf(t).warnings
  t = withPlay(t, (p) => ({ active: next, turn: p.turn + 1, draws: 0, plays: 0, used: [] }))
  t = enterPhase(ctx, t, 0)
  return withPlay(t, (p) => ({ warnings: [...warnings, ...p.warnings].slice(-WARNING_COUNT) }))
}

// ----- Things you do by hand on the table -----

// Call after you drew a card by hand (clicking a deck, or Draw).
export function drewByHand(ctx: GameContext, table: TableState): TableState {
  let t = withPlay(table, (p) => ({ draws: p.draws + 1 }))
  const { draws } = playOf(t)
  const limit = ctx.game.drawsPerTurn
  if (limit > 0 && draws > limit) t = warn(ctx, t, `That's draw number ${draws} this turn (the limit is ${limit}).`)
  return t
}

// Call after a card went from your hand onto the table: it pays the card's
// cost, counts it, and sets off its "when played" abilities.
export function playedFromHand(ctx: GameContext, table: TableState, copyId: string): TableState {
  const piece = table.pieces.find((p) => p.id === copyId)
  if (!piece) return table
  const play = playOf(table)
  const name = cardName(ctx, piece.cardId)
  let t = changePiece(table, copyId, { owner: play.active })
  t = withPlay(t, (p) => ({ plays: p.plays + 1 }))
  t = log(t, `${playerName(ctx, play.active)} played ${name}.`)

  const limit = ctx.game.playsPerTurn
  if (limit > 0 && play.plays + 1 > limit) t = warn(ctx, t, `That's card number ${play.plays + 1} played this turn (the limit is ${limit}).`)

  const cost = costOf(ctx, piece.cardId)
  const resource = ctx.game.costResource
  if (ctx.game.autoPay && resource && cost > 0) t = pay(ctx, t, play.active, resource, cost, name)

  const jobs = abilitiesOf(ctx, piece.cardId)
    .filter(({ ability }) => ability.trigger === 'play')
    .flatMap(({ ability }) => ability.effects.map((effect) => ({ effect, source: { copyId, name, player: play.active } })))
  return runJobs(ctx, t, jobs)
}

// Pays an amount if the player has enough. If not, it warns and pays nothing:
// you can still go ahead, the warning just tells you it wasn't allowed.
function pay(ctx: GameContext, table: TableState, player: number, resourceId: string, amount: number, what: string): TableState {
  const have = playOf(table).resources[player]?.[resourceId] ?? 0
  const res = resourceName(ctx, resourceId)
  if (have < amount) return warn(ctx, table, `${what} costs ${amount} ${res}, but ${playerName(ctx, player)} has ${have}.`)
  return log(changeResource(table, player, resourceId, (n) => n - amount), `Paid ${amount} ${res} for ${what}.`)
}

// The button of an "activate" ability on a card on the table.
export function activate(ctx: GameContext, table: TableState, copyId: string, ability: Ability): TableState {
  const piece = table.pieces.find((p) => p.id === copyId)
  if (!piece) return table
  const player = playOf(table).active
  const name = cardName(ctx, piece.cardId)
  let t = table
  if (ability.tap) {
    if (piece.tapped) t = warn(ctx, t, `${name} is already tapped.`)
    t = changePiece(t, copyId, { tapped: true })
  }
  if (ability.cost > 0 && ability.costResource) t = pay(ctx, t, player, ability.costResource, ability.cost, name)
  t = withPlay(t, (p) => ({ used: [...(p.used ?? []), `${copyId}:${ability.id}`] }))
  t = log(t, `${name}: used an ability.`)
  return runJobs(ctx, t, ability.effects.map((effect) => ({ effect, source: { copyId, name, player } })))
}

// ----- Running effects -----

export function needsChoice(effect: Effect): boolean {
  return effect.kind === 'discard' || ('target' in effect && effect.target === 'chosen')
}

// What the table is waiting for, if anything: the first job in the queue.
export function waitingFor(table: TableState): Job | undefined {
  return table.play?.queue[0]
}

// Runs jobs in order. A "discard 2" becomes two discards. When a job needs
// you to pick a card, the rest wait in the queue until you do (`choose`) or
// skip it (`skipChoice`).
function runJobs(ctx: GameContext, table: TableState, jobs: Job[]): TableState {
  let t = table
  let queue = [...jobs, ...playOf(t).queue]
  while (queue.length > 0) {
    const [job, ...rest] = queue
    const { effect } = job
    if (effect.kind === 'discard' && effect.count > 1) {
      queue = [...Array.from({ length: effect.count }, () => ({ ...job, effect: { ...effect, count: 1 } })), ...rest]
      continue
    }
    if (needsChoice(effect)) {
      const nothing = effect.kind === 'discard' ? t.hand.length === 0 : t.pieces.length === 0
      if (nothing) {
        t = log(t, `${job.source.name}: nothing to ${effect.kind === 'discard' ? 'discard' : 'choose'}, skipped.`)
        queue = rest
        continue
      }
      return withPlay(t, () => ({ queue }))
    }
    const done = apply(ctx, t, job, job.source.copyId)
    t = done.table
    queue = [...done.then, ...rest]
  }
  return withPlay(t, () => ({ queue: [] }))
}

// You clicked a card for the waiting job: a card on the table, or one in
// your hand (for discarding).
export function choose(ctx: GameContext, table: TableState, copyId: string): TableState {
  const [job, ...rest] = playOf(table).queue
  if (!job) return table
  const inHand = table.hand.some((c) => c.id === copyId)
  if (job.effect.kind === 'discard' ? !inHand : inHand) return table
  const done = apply(ctx, withPlay(table, () => ({ queue: [] })), job, copyId)
  return runJobs(ctx, withPlay(done.table, () => ({ queue: rest })), done.then)
}

export function skipChoice(ctx: GameContext, table: TableState): TableState {
  const [job, ...rest] = playOf(table).queue
  if (!job) return table
  const t = log(withPlay(table, () => ({ queue: [] })), `${job.source.name}: skipped "${describeEffect(job.effect, ctx.game)}".`)
  return runJobs(ctx, withPlay(t, () => ({ queue: rest })), [])
}

// Does one effect. `target` is the copy it works on, for card effects.
// Returns the table, and any jobs it set off (a destroyed card's abilities).
function apply(ctx: GameContext, table: TableState, job: Job, target?: string): { table: TableState; then: Job[] } {
  const { effect, source } = job
  const done = (t: TableState) => ({ table: t, then: [] })
  const say = (t: TableState) => log(t, `${source.name}: ${describeEffect(effect, ctx.game, true)}.`)

  switch (effect.kind) {
    case 'draw': {
      let t = table
      for (const player of playersFor(ctx, effect.who, source.player)) {
        for (let i = 0; i < effect.count; i++) t = drawFor(ctx, t, player)
      }
      return done(say(t))
    }
    case 'shuffle': {
      const deck = deckOf(ctx, table, source.player)
      if (!deck) return done(table)
      const t = { ...table, decks: table.decks.map((d) => (d === deck ? { ...d, pile: shuffled(d.pile) } : d)) }
      return done(say(t))
    }
    case 'gain':
    case 'lose':
    case 'set': {
      let t = table
      for (const player of playersFor(ctx, effect.who, source.player)) {
        t = changeResource(t, player, effect.resource, (n) =>
          effect.kind === 'gain' ? n + effect.amount : effect.kind === 'lose' ? n - effect.amount : effect.amount)
        const left = playOf(t).resources[player]?.[effect.resource] ?? 0
        if (left <= 0 && effect.kind === 'lose') {
          t = log(t, `${playerName(ctx, player)} is down to ${left} ${resourceName(ctx, effect.resource)}.`)
        }
      }
      return done(say(t))
    }
    case 'untapAll': {
      const t = { ...table, pieces: table.pieces.map((p) =>
        p.owner === undefined || p.owner === source.player ? { ...p, tapped: false } : p) }
      return done(say(t))
    }
    case 'discard': {
      const copy = table.hand.find((c) => c.id === target)
      const pile = discardOf(ctx, table, source.player)
      if (!copy) return done(table)
      const t = pile ? moveCard(table, { kind: 'hand', id: copy.id }, { kind: 'pile', deckId: pile.id })
        : { ...table, hand: table.hand.filter((c) => c !== copy) }
      return done(log(t, `${source.name}: discarded ${cardName(ctx, copy.cardId)}.`))
    }
  }

  // The rest change one card on the table.
  const piece = table.pieces.find((p) => p.id === target)
  if (!piece) return done(log(table, `${source.name}: the card is gone, skipped.`))
  const name = cardName(ctx, piece.cardId)
  const said = (t: TableState) => log(t, `${source.name}: ${describeEffect(effect, ctx.game, true, name)}.`)

  switch (effect.kind) {
    case 'tap':
      return done(said(changePiece(table, piece.id, { tapped: true })))
    case 'untap':
      return done(said(changePiece(table, piece.id, { tapped: false })))
    case 'bounce': {
      const owner = piece.owner ?? playOf(table).active
      const off = moveCard(table, { kind: 'piece', id: piece.id }, { kind: 'hand', index: table.hand.length })
      // moveCard put it in the tray; if the owner is waiting, hand it to them instead.
      const t = owner === playOf(table).active ? off
        : giveCard({ ...off, hand: off.hand.filter((c) => c.id !== piece.id) }, owner, off.hand.at(-1)!)
      return done(said(t))
    }
    case 'destroy':
      return destroy(ctx, said(table), piece)
    case 'damage':
    case 'buff': {
      const amount = effect.kind === 'damage' ? -effect.amount : effect.amount
      const key = effect.kind === 'buff' && effect.untilEndOfTurn ? 'temp' : 'mods'
      const changes = { ...piece[key], [effect.stat]: (piece[key]?.[effect.stat] ?? 0) + amount }
      let t = said(changePiece(table, piece.id, { [key]: changes }))
      const changed = t.pieces.find((p) => p.id === piece.id)!
      const stat = ctx.game.stats.find((s) => s.id === effect.stat)
      if (stat?.destroyAtZero && statValue(ctx, changed, stat.id) <= 0) {
        t = log(t, `${name} has ${statValue(ctx, changed, stat.id)} ${stat.name}.`)
        return destroy(ctx, t, changed)
      }
      return done(t)
    }
  }
}

// Sends a card to its owner's discard pile (or off the table, if there's no
// pile) and sets off its "when destroyed" abilities.
function destroy(ctx: GameContext, table: TableState, piece: TablePiece): { table: TableState; then: Job[] } {
  const owner = piece.owner ?? playOf(table).active
  const pile = discardOf(ctx, table, owner)
  const t = pile ? moveCard(table, { kind: 'piece', id: piece.id }, { kind: 'pile', deckId: pile.id })
    : { ...table, pieces: table.pieces.filter((p) => p.id !== piece.id) }
  const name = cardName(ctx, piece.cardId)
  const then = abilitiesOf(ctx, piece.cardId)
    .filter(({ ability }) => ability.trigger === 'destroyed')
    // The card isn't on the table any more, so "this card" effects have nothing to work on.
    .flatMap(({ ability }) => ability.effects.map((effect) => ({ effect, source: { name, player: owner } })))
  return { table: log(t, `${name} was destroyed.`), then }
}
