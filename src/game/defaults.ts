import { fieldElements } from '../project/cards'
import type { Project } from '../project/types'
import { newId } from '../rules/model'
import type { Ability, Effect, EffectKind, GameSetup } from './types'

// A first game setup to start from: two players with 20 Life, Mana that
// grows by one each turn, a classic three-phase turn and a starting hand of
// five. Fields called something like "Cost", "Attack" or "Health" are hooked
// up straight away.
export function starterGame(project: Project): GameSetup {
  const fields = fieldElements(project.template).filter((el) => el.type === 'text')
  const find = (...names: string[]) => fields.find((el) => {
    const name = el.field!.name.toLowerCase()
    return names.some((n) => name.includes(n))
  })?.id

  const life = { id: newId('res'), name: 'Life', start: 20 }
  const mana = { id: newId('res'), name: 'Mana', start: 0 }
  const attack = { id: newId('stat'), name: 'Attack', fieldId: find('attack', 'power', 'atk', 'strength'), destroyAtZero: false }
  const health = { id: newId('stat'), name: 'Health', fieldId: find('health', 'defense', 'defence', 'toughness', 'hp', 'life'), destroyAtZero: true }
  const table = project.table
  const deckId = table?.decks.find((d) => !d.faceUp)?.id
  const discardId = table?.decks.find((d) => d.faceUp)?.id

  return {
    players: [
      { id: newId('player'), name: 'Player 1', deckId, discardId },
      { id: newId('player'), name: 'Player 2', deckId, discardId },
    ],
    resources: [life, mana],
    stats: [attack, health],
    costFieldId: find('cost', 'mana', 'price'),
    costResource: mana.id,
    handLimit: 7,
    drawsPerTurn: 0,
    playsPerTurn: 0,
    setup: [{ kind: 'draw', count: 5, who: 'you' }],
    phases: [
      { id: newId('phase'), name: 'Start', effects: [
        { kind: 'untapAll' },
        { kind: 'draw', count: 1, who: 'you' },
        { kind: 'gain', resource: mana.id, amount: 1, who: 'you' },
      ] },
      { id: newId('phase'), name: 'Main', effects: [] },
      { id: newId('phase'), name: 'End', effects: [] },
    ],
    // Cards with an Attack and a Health stat can attack, and you lose at 0 Life.
    combat: attack.fieldId && health.fieldId
      ? { attackStat: attack.id, healthStat: health.id, lifeResource: life.id } : undefined,
    loseAtZero: life.id,
    loseOnEmptyDeck: false,
    warnings: true,
    autoPay: true,
    cardAbilities: {},
    keywordAbilities: {},
  }
}

// A new effect of some kind, with sensible settings to change from.
export function defaultEffect(kind: EffectKind, game: GameSetup): Effect {
  const resource = game.resources[0]?.id ?? ''
  const stat = game.stats[0]?.id ?? ''
  switch (kind) {
    case 'draw': return { kind, count: 1, who: 'you' }
    case 'discard': return { kind, count: 1 }
    case 'gain':
    case 'lose':
    case 'set': return { kind, resource, amount: 1, who: kind === 'lose' ? 'opponent' : 'you' }
    case 'damage': return { kind, stat: game.stats.find((s) => s.destroyAtZero)?.id ?? stat, amount: 1, target: 'chosen' }
    case 'buff': return { kind, stat, amount: 1, target: 'self', untilEndOfTurn: false }
    case 'destroy':
    case 'bounce':
    case 'tap':
    case 'untap': return { kind, target: 'chosen' }
    case 'untapAll':
    case 'shuffle':
    case 'fight': return { kind }
  }
}

export function newAbility(game: GameSetup): Ability {
  return {
    id: newId('ability'), trigger: 'play', cost: 0, costResource: game.costResource ?? game.resources[0]?.id ?? '',
    tap: false, effects: [{ kind: 'draw', count: 1, who: 'you' }],
  }
}

// Reads a game setup from a saved file. Missing parts get their defaults, so
// an odd or older file can't break the tabs.
export function parseGame(data: unknown): GameSetup | undefined {
  if (!data || typeof data !== 'object') return undefined
  const g = data as Partial<GameSetup>
  if (!Array.isArray(g.players) || !Array.isArray(g.phases)) return undefined
  const list = <T,>(x: T[] | undefined) => (Array.isArray(x) ? x : [])
  const map = <T,>(x: Record<string, T> | undefined) => (x && typeof x === 'object' ? x : {})
  return {
    players: g.players,
    resources: list(g.resources),
    stats: list(g.stats),
    costFieldId: g.costFieldId,
    costResource: g.costResource,
    handLimit: Number(g.handLimit) || 0,
    drawsPerTurn: Number(g.drawsPerTurn) || 0,
    playsPerTurn: Number(g.playsPerTurn) || 0,
    setup: list(g.setup),
    phases: g.phases,
    warnings: g.warnings ?? true,
    autoPay: g.autoPay ?? true,
    combat: g.combat && typeof g.combat === 'object' ? g.combat : undefined,
    loseAtZero: g.loseAtZero,
    loseOnEmptyDeck: g.loseOnEmptyDeck ?? false,
    cardAbilities: map(g.cardAbilities),
    keywordAbilities: map(g.keywordAbilities),
  }
}
