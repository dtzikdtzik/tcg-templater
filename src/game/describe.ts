import type { Ability, Effect, EffectKind, GameSetup, PlayerWho, Trigger } from './types'

// Turns effects and abilities into plain sentences, like
// "When played: draw 2 cards, then give this card +1 Attack."
// The editor shows them so you can read back what you built, and the
// table's log uses them to say what happened.

export const EFFECT_LABELS: Record<EffectKind, string> = {
  draw: 'Draw cards',
  discard: 'Discard cards',
  gain: 'Gain a resource',
  lose: 'Lose a resource',
  set: 'Set a resource to',
  damage: 'Deal damage to a card',
  buff: 'Change a stat',
  destroy: 'Destroy a card',
  bounce: 'Return a card to hand',
  tap: 'Tap a card',
  untap: 'Untap a card',
  untapAll: 'Untap all your cards',
  shuffle: 'Shuffle your deck',
  fight: 'Fight a card',
}

export const TRIGGER_LABELS: Record<Trigger, string> = {
  play: 'When played',
  activate: 'When you use it',
  turnStart: 'At the start of your turn',
  destroyed: 'When destroyed',
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function subject(who: PlayerWho, past: boolean): { name: string; s: string } {
  if (past) return { name: who === 'you' ? '' : who === 'each' ? 'each player ' : 'the opponent ', s: '' }
  if (who === 'you') return { name: '', s: '' }
  return { name: who === 'each' ? 'each player ' : 'your opponent ', s: 's' }
}

// `past` gives the log's wording ("drew 2 cards"); `cardName` replaces
// "a card you choose" with the card that was picked.
export function describeEffect(effect: Effect, game: GameSetup, past = false, cardName?: string): string {
  const res = (id: string) => game.resources.find((r) => r.id === id)?.name ?? '(no resource)'
  const stat = (id: string) => game.stats.find((s) => s.id === id)?.name ?? '(no stat)'
  const card = (target: 'chosen' | 'self') => cardName ?? (target === 'self' ? 'this card' : 'a card you choose')
  const verb = (now: string, s: string, then: string) => (past ? then : `${now}${s}`)

  switch (effect.kind) {
    case 'draw': {
      const who = subject(effect.who, past)
      return `${who.name}${verb('draw', who.s, 'drew')} ${plural(effect.count, 'card')}`
    }
    case 'discard':
      return past ? `discarded ${plural(effect.count, 'card')}` : `discard ${plural(effect.count, 'card')} (you choose)`
    case 'gain':
    case 'lose': {
      const who = subject(effect.who, past)
      const word = effect.kind === 'gain' ? verb('gain', who.s, 'gained') : verb('lose', who.s, 'lost')
      return `${who.name}${word} ${effect.amount} ${res(effect.resource)}`
    }
    case 'set': {
      const whose = effect.who === 'you' ? 'your' : effect.who === 'each' ? "each player's" : "your opponent's"
      const to = effect.from ? `${effect.who === 'you' ? 'your' : 'their'} ${res(effect.from)}` : `${effect.amount}`
      return `${verb('set', '', 'set')} ${whose} ${res(effect.resource)} to ${to}`
    }
    case 'damage':
      return `${verb('deal', '', 'dealt')} ${effect.amount} damage to ${card(effect.target)} (${stat(effect.stat)})`
    case 'buff': {
      const sign = effect.amount >= 0 ? `+${effect.amount}` : `${effect.amount}`
      return `${verb('give', '', 'gave')} ${card(effect.target)} ${sign} ${stat(effect.stat)}${effect.untilEndOfTurn ? ' until end of turn' : ''}`
    }
    case 'destroy':
      return `${verb('destroy', '', 'destroyed')} ${card(effect.target)}`
    case 'bounce':
      return `${verb('return', '', 'returned')} ${card(effect.target)} to its owner's hand`
    case 'tap':
      return `${verb('tap', '', 'tapped')} ${card(effect.target)}`
    case 'untap':
      return `${verb('untap', '', 'untapped')} ${card(effect.target)}`
    case 'untapAll':
      return `${verb('untap', '', 'untapped')} all your cards`
    case 'shuffle':
      return `${verb('shuffle', '', 'shuffled')} your deck`
    case 'fight':
      return `${verb('fight', '', 'fought')} ${cardName ?? 'a card you choose'} (each deals its attack to the other)`
  }
}

export function describeEffects(effects: Effect[], game: GameSetup): string {
  if (effects.length === 0) return 'nothing yet'
  return effects.map((e) => describeEffect(e, game)).join(', then ')
}

export function describeCost(ability: Ability, game: GameSetup): string {
  const parts: string[] = []
  if (ability.cost > 0) parts.push(`pay ${ability.cost} ${game.resources.find((r) => r.id === ability.costResource)?.name ?? ''}`.trim())
  if (ability.tap) parts.push('tap it')
  return parts.join(' and ')
}

export function describeAbility(ability: Ability, game: GameSetup): string {
  const cost = ability.trigger === 'activate' ? describeCost(ability, game) : ''
  const when = ability.trigger === 'activate' ? (cost ? `Use (${cost})` : 'Use') : TRIGGER_LABELS[ability.trigger]
  const what = describeEffects(ability.effects, game)
  return `${when}: ${what.charAt(0).toUpperCase()}${what.slice(1)}.`
}
