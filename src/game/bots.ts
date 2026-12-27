import { cardSize } from '../editor/card'
import { type CardCopy, moveCard, type TableState } from '../table/model'
import {
  abilitiesOf, activate, attackCard, attackPlayer, attackTargets, cantAttack, choose, costOf, discardFromHand,
  type GameContext, isOver, log, nextPhase, playedFromHand, playerName, skipChoice, statValue, waitingFor,
} from './engine'

// Bots: players the computer plays for you.
//
// This is the groundwork, kept apart from the engine on purpose. The engine
// (engine.ts) knows the rules; a bot only decides. Every turn looks like this:
//
//   1. legalActions()  lists what the player whose turn it is may do now,
//                      following the rules strictly (a person gets warnings,
//                      a bot simply isn't offered moves that break a rule).
//   2. bot.pick()      chooses one of them.
//   3. applyAction()   does it, with the same engine functions your clicks use.
//
// ...until the bot picks "pass" in the last phase and the turn moves on.
// Because a bot only ever picks from a list, a new bot is just a new `pick`.

// One thing a player can do.
export type BotAction =
  | { kind: 'play'; copyId: string }
  | { kind: 'activate'; copyId: string; abilityId: string }
  | { kind: 'choose'; copyId: string }
  | { kind: 'skip' }
  // Attack the opponent, or (with `target`) one of their cards.
  | { kind: 'attack'; copyId: string; target?: string }
  // Throw a card from hand away, to get down to the hand limit.
  | { kind: 'discard'; copyId: string }
  // Done with this phase: go to the next one (or end the turn).
  | { kind: 'pass' }

export type Bot = {
  id: string
  name: string
  about: string
  pick: (ctx: GameContext, table: TableState, actions: BotAction[], random: () => number) => BotAction
}

// ----- What a player may do -----

export function handOf(table: TableState, player: number): CardCopy[] {
  return table.play?.active === player ? table.hand : table.otherHands?.[player] ?? []
}

function have(table: TableState, player: number, resourceId: string): number {
  return table.play?.resources[player]?.[resourceId] ?? 0
}

export function legalActions(ctx: GameContext, table: TableState): BotAction[] {
  const play = table.play
  if (!play || isOver(table)) return []
  const { game } = ctx

  // While an effect waits for a card, that's the only question.
  const job = waitingFor(table)
  if (job) {
    const options = job.effect.kind === 'discard' ? table.hand : table.pieces
    return [...options.map((c) => ({ kind: 'choose' as const, copyId: c.id })), { kind: 'skip' }]
  }

  // Too many cards at the end of the turn: discard down to the limit first.
  const lastPhase = play.phase + 1 >= game.phases.length
  if (lastPhase && game.handLimit > 0 && table.hand.length > game.handLimit) {
    return table.hand.map((c) => ({ kind: 'discard' as const, copyId: c.id }))
  }

  const actions: BotAction[] = [{ kind: 'pass' }]
  const canPlayMore = game.playsPerTurn === 0 || play.plays < game.playsPerTurn
  for (const copy of canPlayMore ? table.hand : []) {
    const cost = costOf(ctx, copy.cardId)
    const affordable = !game.costResource || cost <= 0 || have(table, play.active, game.costResource) >= cost
    if (affordable) actions.push({ kind: 'play', copyId: copy.id })
  }
  for (const piece of table.pieces) {
    if (piece.owner !== play.active || piece.faceDown) continue
    for (const { ability } of abilitiesOf(ctx, piece.cardId)) {
      if (ability.trigger !== 'activate') continue
      if (ability.tap && piece.tapped) continue
      if (ability.cost > 0 && ability.costResource && have(table, play.active, ability.costResource) < ability.cost) continue
      // Once per turn each, so a free ability can't keep a bot busy forever.
      if (play.used?.includes(`${piece.id}:${ability.id}`)) continue
      actions.push({ kind: 'activate', copyId: piece.id, abilityId: ability.id })
    }
    if (piece.owner === play.active && !cantAttack(ctx, table, piece)) {
      const targets = attackTargets(ctx, table, piece)
      if (targets.player) actions.push({ kind: 'attack', copyId: piece.id })
      for (const target of targets.cards) actions.push({ kind: 'attack', copyId: piece.id, target })
    }
  }
  return actions
}

// ----- Doing it -----

// Where a bot puts a card it plays: the next free spot in its own strip of
// the first zone (each player gets a band, top to bottom), or next to the
// decks if there's no zone.
export function freeSpot(ctx: GameContext, table: TableState, player: number): { x: number; y: number } {
  const card = cardSize(ctx.template)
  const gap = 4
  const players = Math.max(1, ctx.game.players.length)
  const zone = table.zones[0] ?? {
    x: Math.max(0, ...table.decks.map((d) => d.x)) + card.width, y: 0, width: card.width * 6, height: card.height * players,
  }
  const band = zone.height / players
  const top = zone.y + band * player
  const columns = Math.max(1, Math.floor(zone.width / (card.width + gap)))
  const rows = Math.max(1, Math.floor(band / (card.height + gap)))
  const taken = (x: number, y: number) => table.pieces.some((p) =>
    Math.abs(p.x - x) < card.width * 0.8 && Math.abs(p.y - y) < card.height * 0.8)
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const x = zone.x + gap + card.width / 2 + col * (card.width + gap)
      const y = top + gap + card.height / 2 + row * (card.height + gap)
      if (!taken(x, y)) return { x, y }
    }
  }
  // Full: stack a little off the first spot.
  return { x: zone.x + card.width / 2 + gap * 2, y: top + card.height / 2 + gap * 2 }
}

export function applyAction(ctx: GameContext, table: TableState, action: BotAction): TableState {
  const play = table.play
  if (!play) return table
  switch (action.kind) {
    case 'pass':
      return nextPhase(ctx, table)
    case 'skip':
      return skipChoice(ctx, table)
    case 'choose':
      return choose(ctx, table, action.copyId)
    case 'play': {
      const at = freeSpot(ctx, table, play.active)
      return playedFromHand(ctx, moveCard(table, { kind: 'hand', id: action.copyId }, { kind: 'table', ...at }), action.copyId)
    }
    case 'attack':
      return action.target ? attackCard(ctx, table, action.copyId, action.target) : attackPlayer(ctx, table, action.copyId)
    case 'discard':
      return discardFromHand(ctx, table, action.copyId)
    case 'activate': {
      const piece = table.pieces.find((p) => p.id === action.copyId)
      const found = piece && abilitiesOf(ctx, piece.cardId).find(({ ability }) => ability.id === action.abilityId)
      return found ? activate(ctx, table, action.copyId, found.ability) : table
    }
  }
}

// Lets a bot play until its turn is over. `maxSteps` is a safety net: if a
// bot never passes, the turn is ended for it.
export function playBotTurn(ctx: GameContext, table: TableState, bot: Bot, random = Math.random, maxSteps = 100): TableState {
  const start = table.play
  if (!start) return table
  let t = log(table, `🤖 ${playerName(ctx, start.active)} (${bot.name} bot) is playing.`)
  for (let step = 0; step < maxSteps; step++) {
    const play = t.play
    if (!play || play.turn !== start.turn || isOver(t)) return t
    t = applyAction(ctx, t, bot.pick(ctx, t, legalActions(ctx, t), random))
  }
  t = log(t, `🤖 ${bot.name} bot took more than ${maxSteps} steps, so its turn was ended.`)
  while (t.play && t.play.turn === start.turn && !isOver(t)) t = nextPhase(ctx, t)
  return t
}

// ----- How good a position looks -----

// How much each thing on the table is worth to a bot, in points. These are
// deliberately plain guesses that work for "typical" games. A game can say
// what its resources are worth on the Game tab (Resource.worth), and winning
// beats everything.
export type Weights = {
  resource: number
  // The resource cards are paid with is spent all the time, so it's worth less.
  costResource: number
  cardInHand: number
  cardOnTable: number
  // Per point of the card's cost and of each stat, for cards on the table.
  perCost: number
  perStat: number
  tapped: number
}

export const DEFAULT_WEIGHTS: Weights = {
  resource: 1, costResource: 0.5, cardInHand: 0.5, cardOnTable: 1, perCost: 0.5, perStat: 0.25, tapped: -0.1,
}

const WIN = 1000

// One number for "how well is this player doing": their things minus their
// opponents' things (shared between the opponents when there are several).
export function score(ctx: GameContext, table: TableState, player: number, w: Weights = DEFAULT_WEIGHTS): number {
  const play = table.play
  if (!play) return 0
  if (play.winner !== undefined) return play.winner === player ? WIN : -WIN
  const { game } = ctx
  const others = Math.max(1, game.players.length - 1)
  const side = (p: number | undefined) => (p === undefined ? 0 : p === player ? 1 : -1 / others)
  let total = 0
  game.players.forEach((_, p) => {
    for (const r of game.resources) {
      const weight = r.worth ?? (r.id === game.costResource ? w.costResource : w.resource)
      total += side(p) * weight * have(table, p, r.id)
    }
    total += side(p) * w.cardInHand * handOf(table, p).length
  })
  for (const piece of table.pieces) {
    const stats = game.stats.reduce((sum, s) => sum + statValue(ctx, piece, s.id), 0)
    const value = w.cardOnTable + w.perCost * costOf(ctx, piece.cardId) + w.perStat * stats + (piece.tapped ? w.tapped : 0)
    total += side(piece.owner) * value
  }
  return total
}

// ----- The bots -----

function randomItem<T>(list: T[], random: () => number): T {
  return list[Math.floor(random() * list.length)]
}

// Picks any move it's allowed. Good for checking that nothing breaks, and as
// the weakest possible opponent.
export const randomBot: Bot = {
  id: 'random',
  name: 'Random',
  about: 'Makes any move the rules allow, at random.',
  pick(_ctx, _table, actions, random) {
    const moves = actions.filter((a) => a.kind !== 'pass' && a.kind !== 'skip')
    // Passes now and then, so turns don't take forever.
    const stop = actions.find((a) => a.kind === 'pass' || a.kind === 'skip')
    if (stop && (moves.length === 0 || random() < 0.25)) return stop
    return randomItem(moves, random)
  },
}

// When an effect waits for a card, picks the card that scores best right away.
// Used to look ahead past "play this, then choose a target".
function settle(ctx: GameContext, table: TableState, player: number, limit = 8): TableState {
  let t = table
  for (let i = 0; i < limit && waitingFor(t); i++) {
    t = best(ctx, t, player, legalActions(ctx, t)).after
  }
  return t
}

function best(ctx: GameContext, table: TableState, player: number, actions: BotAction[]) {
  let top = { action: actions[0], after: table, value: -Infinity }
  for (const action of actions) {
    const after = applyAction(ctx, table, action)
    const value = score(ctx, after, player)
    if (value > top.value) top = { action, after, value }
  }
  return top
}

// Tries every move on a copy of the table (the functions are pure, so that's
// free), finishes any choice it leads to, and keeps the one that scores best.
// Passes when nothing makes things better. It only looks one move ahead and
// can't plan for the opponent's turn.
export const simpleBot: Bot = {
  id: 'simple',
  name: 'Simple',
  about: 'Tries every move it may make and keeps the one that leaves it best off. Looks one move ahead.',
  pick(ctx, table, actions) {
    const player = table.play!.active
    // A question that must be answered (a card to pick, cards to discard).
    if (waitingFor(table) || !actions.some((a) => a.kind === 'pass')) return best(ctx, table, player, actions).action
    const now = score(ctx, table, player)
    let top: { action: BotAction; value: number } = { action: { kind: 'pass' }, value: now + 0.01 }
    for (const action of actions) {
      if (action.kind === 'pass') continue
      const value = score(ctx, settle(ctx, applyAction(ctx, table, action), player), player)
      if (value > top.value) top = { action, value }
    }
    return top.action
  },
}

export const BOTS: Bot[] = [simpleBot, randomBot]

export function botFor(ctx: GameContext, player: number): Bot | undefined {
  const id = ctx.game.players[player]?.bot
  return id ? BOTS.find((b) => b.id === id) : undefined
}
