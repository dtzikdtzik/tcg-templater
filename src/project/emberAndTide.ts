import { cardSize } from '../editor/card'
import type { CardElement } from '../editor/types'
import type { Ability, Effect, GameSetup } from '../game/types'
import { newId } from '../rules/model'
import { makeDeck, rebuildPile, type TableState, type TableZone, ZONE_COLORS } from '../table/model'
import { newCardId } from './cards'
import type { Card, Keyword, Project, RuleSection } from './types'

// "Ember & Tide": a small, complete example game, ready to play on the Table
// against a bot. It's a stripped-down mix of the rules most fantasy card
// games share: Life, mana that grows each turn, creatures that attack,
// spells, and three classic keywords (Guard, Flying, Swift).
//
// It's built on the Gilded Arcana template (passed in as `base`), with its
// crimson frame for the Ember deck and sapphire for the Tide deck. Everything
// else lives in the project: the cards, two decks on the Table, the rulebook
// and glossary on the Rules tab, and the game setup and card abilities on the
// Game tab. So it's also a worked example of how those tabs fit together.

type Faction = 'ember' | 'tide'

// One card of the set. `abilities` are what the Game tab runs; `rules` is
// what's printed. Keep the two saying the same thing!
type CardDef = {
  name: string
  cost: number
  type: string
  attack?: number
  defense?: number
  rules: string
  abilities?: (r: Refs) => Ability[]
}

// The ids that abilities refer to.
type Refs = { life: string; crystals: string; mana: string; attack: string; defense: string }

const FRAMES: Record<Faction, string> = {
  ember: 'builtin:frames/gilded/crimson-frame',
  tide: 'builtin:frames/gilded/sapphire-frame',
}
// Each card has its own picture in samples/art/ember-tide/, named after the
// card ("Cinder Hound" -> cinder-hound.svg). Moonwell Oracle shares its
// picture with the Gilded Arcana sample.
function artFor(name: string): string {
  if (name === 'Moonwell Oracle') return 'builtin:art/gilded/moonwell-oracle'
  return `builtin:art/ember-tide/${name.toLowerCase().replace(/[^a-z]+/g, '-')}`
}

// ----- Small helpers for abilities -----

function ability(trigger: Ability['trigger'], ...effects: Effect[]): Ability {
  return { id: newId('ability'), trigger, cost: 0, costResource: '', tap: false, effects }
}
const whenPlayed = (...effects: Effect[]) => ability('play', ...effects)
const eachTurn = (...effects: Effect[]) => ability('turnStart', ...effects)
// A spell does its thing and goes to the discard pile. It leaves the table
// first, so it isn't in the way when you pick a target.
const spell = (...effects: Effect[]) => [whenPlayed({ kind: 'destroy', target: 'self' }, ...effects)]

// ----- The cards -----

const EMBER: CardDef[] = [
  { name: 'Ember Squire', cost: 1, type: 'Creature — Soldier', attack: 2, defense: 1,
    rules: '*Every legend starts by carrying someone else\'s sword.*' },
  { name: 'Cinder Hound', cost: 2, type: 'Creature — Beast', attack: 2, defense: 2, rules: '**Swift**' },
  { name: 'Reckless Raider', cost: 2, type: 'Creature — Raider', attack: 3, defense: 2,
    rules: '*First through the gate, last to ask why.*' },
  { name: 'Flamecaller Adept', cost: 3, type: 'Creature — Mage', attack: 2, defense: 2,
    rules: 'When played, deal 1 damage to a card.',
    abilities: (r) => [whenPlayed({ kind: 'damage', stat: r.defense, amount: 1, target: 'chosen' })] },
  { name: 'Ashblade Duelist', cost: 3, type: 'Creature — Knight', attack: 3, defense: 3,
    rules: '*She has never lost a duel. She has lost several swords.*' },
  { name: 'Gate Breaker', cost: 4, type: 'Creature — Giant', attack: 4, defense: 3, rules: '**Swift**' },
  { name: 'Blazewing Drake', cost: 5, type: 'Creature — Dragon', attack: 4, defense: 4, rules: '**Flying**' },
  { name: 'Warlord of Ash', cost: 6, type: 'Creature — Champion', attack: 5, defense: 5,
    rules: '**Swift**\n*Where he marches, the grass doesn\'t grow back.*' },
  { name: 'Firebolt', cost: 1, type: 'Spell', rules: 'Deal 2 damage to a card.',
    abilities: (r) => spell({ kind: 'damage', stat: r.defense, amount: 2, target: 'chosen' }) },
  { name: 'Scorch', cost: 2, type: 'Spell', rules: 'Your opponent loses 3 Life.',
    abilities: (r) => spell({ kind: 'lose', resource: r.life, amount: 3, who: 'opponent' }) },
  { name: 'Battle Cry', cost: 2, type: 'Spell', rules: 'A card gets +2 Attack this turn.\nDraw a card.',
    abilities: (r) => spell({ kind: 'buff', stat: r.attack, amount: 2, target: 'chosen', untilEndOfTurn: true },
      { kind: 'draw', count: 1, who: 'you' }) },
  { name: 'Ember Shrine', cost: 3, type: 'Relic', rules: 'At the start of your turn, your opponent loses 1 Life.',
    abilities: (r) => [eachTurn({ kind: 'lose', resource: r.life, amount: 1, who: 'opponent' })] },
]

const TIDE: CardDef[] = [
  { name: 'Tide Acolyte', cost: 1, type: 'Creature — Cleric', attack: 1, defense: 2, rules: 'When played, gain 2 Life.',
    abilities: (r) => [whenPlayed({ kind: 'gain', resource: r.life, amount: 2, who: 'you' })] },
  { name: 'Shieldbearer', cost: 2, type: 'Creature — Soldier', attack: 1, defense: 3, rules: '**Guard**' },
  { name: 'Moonwell Oracle', cost: 2, type: 'Creature — Seer', attack: 1, defense: 3, rules: 'When played, draw a card.',
    abilities: () => [whenPlayed({ kind: 'draw', count: 1, who: 'you' })] },
  { name: 'Skyglass Heron', cost: 3, type: 'Creature — Bird', attack: 2, defense: 3, rules: '**Flying**' },
  { name: 'Reef Sentinel', cost: 3, type: 'Creature — Golem', attack: 2, defense: 4, rules: '**Guard**' },
  { name: 'Harbor Warden', cost: 4, type: 'Creature — Knight', attack: 3, defense: 4,
    rules: 'At the start of your turn, gain 1 Life.',
    abilities: (r) => [eachTurn({ kind: 'gain', resource: r.life, amount: 1, who: 'you' })] },
  { name: 'Stormcaller', cost: 5, type: 'Creature — Mage', attack: 4, defense: 4,
    rules: 'When played, deal 2 damage to a card.',
    abilities: (r) => [whenPlayed({ kind: 'damage', stat: r.defense, amount: 2, target: 'chosen' })] },
  { name: 'Deepwater Leviathan', cost: 7, type: 'Creature — Leviathan', attack: 6, defense: 7, rules: '**Guard**' },
  { name: 'Frost Bind', cost: 1, type: 'Spell', rules: 'Tap a card.\nDraw a card.',
    abilities: () => spell({ kind: 'tap', target: 'chosen' }, { kind: 'draw', count: 1, who: 'you' }) },
  { name: 'Ebb Tide', cost: 2, type: 'Spell', rules: 'Return a card to its owner\'s hand.',
    abilities: () => spell({ kind: 'bounce', target: 'chosen' }) },
  { name: 'Starfall', cost: 4, type: 'Spell', rules: 'Destroy a card.',
    abilities: () => spell({ kind: 'destroy', target: 'chosen' }) },
  { name: 'Crystal Font', cost: 2, type: 'Relic', rules: 'When played, gain 1 Crystal.',
    abilities: (r) => [whenPlayed({ kind: 'gain', resource: r.crystals, amount: 1, who: 'you' })] },
]

const COPIES = 2

// ----- The rulebook (Rules tab) -----

const RULES: [title: string, text: string][] = [
  ['Overview', `**Ember & Tide** is a small duel for two players: the fiery, fast **Ember** deck against the patient,
defensive **Tide** deck. Bring your opponent from 20 Life to 0 to win.

It's an example game: a bare-bones mix of the rules most fantasy card games share, set up so the Table can run it
and a bot can play it. Change anything you like.`],
  ['Setup', `- Each player has a deck of 24 cards (2 copies of 12). Shuffle it.
- Each player starts with **20 Life**, **0 Crystals** and **0 Mana**.
- Each player draws **5 cards**.
- **Ember goes first.** Going first is a big head start, so to even it out Ember starts with **25 Life** and
  draws **1 more card**, and Tide starts with **1 Crystal** (so Tide has 2 Mana on its first turn).`],
  ['Your turn', `1. **Start:** untap all your cards, draw a card, gain 1 **Crystal**, then your **Mana** fills up to your
   number of Crystals. (So you have 1 Mana on your first turn, 2 on your second, and so on.)
   Your "at the start of your turn" cards go off.
2. **Main:** play cards from your hand by paying their cost in Mana, and attack with your creatures (see
   Attacking), in any order.
3. **End:** if you have more than **7 cards** in hand, discard down to 7. Unspent Mana is lost.`],
  ['Card types', `- **Creatures** have Attack (bottom left) and Defense (bottom right). They stay on the table and can attack.
- **Spells** do what they say, then go to your discard pile.
- **Relics** stay on the table and keep working, but can't attack or be attacked.`],
  ['Attacking', `Each untapped creature of yours can attack once per turn, but not on the turn it was played (unless it
has **Swift**). To attack, tap it and pick a target:

- **Your opponent:** they lose Life equal to its Attack.
- **One of their creatures:** both creatures deal damage equal to their Attack to each other.

The attacker always picks; there's no blocking. Instead, creatures with **Guard** protect their player.

Damage stays: a creature's Defense goes down by the damage it takes, and when it reaches 0 the creature is destroyed
and goes to its owner's discard pile.`],
  ['Winning', `A player whose Life drops to 0 loses. So does a player who has to draw from an empty deck.`],
  ['Playing on the Table', `Open the **Table** tab and press **Start a game**. You're Ember; the Tide deck is played by
the Simple bot (change that on the Game tab, Setup page). Drag a card from your hand onto the table to play it; its
cost is paid for you. To attack, click your creature and use its **Attack** buttons on the right. Press
**End turn** when you're done.`],
]

const KEYWORDS: [name: string, text: string][] = [
  ['Guard', 'While you have an untapped creature with Guard, enemy creatures must attack a Guard creature (not you or your other creatures).'],
  ['Flying', 'Ignores Guard. Only creatures with Flying can attack it.'],
  ['Swift', 'Can attack the turn it was played.'],
]

// The texts above are wrapped to fit the code; join the wrapped lines back up
// (but keep list items and blank lines).
function unwrap(text: string): string {
  return text.replace(/\n {2,3}/g, ' ').replace(/\n(?![-\d\n])/g, ' ')
}

// ----- Building the project -----

export function emberAndTide(base: Project): Project {
  const el = (name: string) => base.template.elements.find((e) => e.field?.name === name)?.id ?? `el-${name.toLowerCase()}`
  const ids = { art: el('Art'), frame: el('Frame'), name: el('Name'), cost: el('Cost'), type: el('Type'), rules: el('Rules'),
    attack: el('Attack'), defense: el('Defense') }

  const refs: Refs = { life: newId('res'), crystals: newId('res'), mana: newId('res'), attack: newId('stat'), defense: newId('stat') }
  const cardAbilities: Record<string, Ability[]> = {}
  const make = (faction: Faction) => (def: CardDef): Card => {
    const card: Card = {
      id: newCardId(),
      values: {
        [ids.art]: artFor(def.name), [ids.frame]: FRAMES[faction], [ids.name]: def.name, [ids.cost]: String(def.cost),
        [ids.type]: def.type, [ids.rules]: def.rules,
        [ids.attack]: def.attack === undefined ? '' : String(def.attack),
        [ids.defense]: def.defense === undefined ? '' : String(def.defense),
      },
    }
    if (def.abilities) cardAbilities[card.id] = def.abilities(refs)
    return card
  }
  const ember = EMBER.map(make('ember'))
  const tide = TIDE.map(make('tide'))
  const cards = [...ember, ...tide]

  // The Design tab shows the first card.
  const first = cards[0].values
  const elements = base.template.elements.map((e): CardElement => {
    const value = e.field ? first[e.id] : undefined
    if (value === undefined) return e
    if (e.type === 'text') return { ...e, text: value }
    if (e.type === 'image') return { ...e, assetId: value }
    return e
  })

  const glossary: Keyword[] = KEYWORDS.map(([name, text]) => ({ id: newId('kw'), name, text }))
  const keyword = (name: string) => glossary.find((k) => k.name === name)!.id
  const rules: RuleSection[] = RULES.map(([title, text]) => ({ id: newId('rule'), title, text: unwrap(text) }))

  const table = makeTable(base, ember, tide)
  const [emberDeck, tideDeck, emberDiscard, tideDiscard] = table.decks
  const phases = [
    { id: newId('phase'), name: 'Start', effects: [
      { kind: 'untapAll' },
      { kind: 'draw', count: 1, who: 'you' },
      { kind: 'gain', resource: refs.crystals, amount: 1, who: 'you' },
      { kind: 'set', resource: refs.mana, amount: 0, who: 'you', from: refs.crystals },
    ] satisfies Effect[] },
    { id: newId('phase'), name: 'Main', effects: [] },
    { id: newId('phase'), name: 'End', effects: [] },
  ]

  const game: GameSetup = {
    players: [
      // Going first is a big head start (you're always a Crystal ahead), so
      // each seat gets something. Tested over thousands of bot games: with
      // these, each deck and each seat wins about half the time.
      { id: newId('player'), name: 'Ember', deckId: emberDeck.id, discardId: emberDiscard.id, setup: [
        { kind: 'gain', resource: refs.life, amount: 5, who: 'you' },
        { kind: 'draw', count: 1, who: 'you' },
      ] },
      { id: newId('player'), name: 'Tide', deckId: tideDeck.id, discardId: tideDiscard.id, bot: 'simple', setup: [
        { kind: 'gain', resource: refs.crystals, amount: 1, who: 'you' },
      ] },
    ],
    // What each is worth to a bot: Mana refills every turn, so saving it is
    // worth nothing; a Crystal is worth a little more than a card.
    resources: [
      { id: refs.life, name: 'Life', start: 20, worth: 1 },
      { id: refs.crystals, name: 'Crystals', start: 0, worth: 2 },
      { id: refs.mana, name: 'Mana', start: 0, worth: 0 },
    ],
    stats: [
      { id: refs.attack, name: 'Attack', fieldId: ids.attack, destroyAtZero: false },
      { id: refs.defense, name: 'Defense', fieldId: ids.defense, destroyAtZero: true },
    ],
    costFieldId: ids.cost,
    costResource: refs.mana,
    handLimit: 7,
    drawsPerTurn: 0,
    playsPerTurn: 0,
    setup: [{ kind: 'draw', count: 5, who: 'you' }],
    phases,
    combat: {
      attackStat: refs.attack, healthStat: refs.defense, lifeResource: refs.life,
      guardKeyword: keyword('Guard'), flyingKeyword: keyword('Flying'), swiftKeyword: keyword('Swift'),
    },
    loseAtZero: refs.life,
    loseOnEmptyDeck: true,
    warnings: true,
    autoPay: true,
    cardAbilities,
    keywordAbilities: {},
  }

  return {
    template: { ...base.template, name: 'Ember & Tide', elements },
    cards,
    rules,
    glossary,
    table,
    game,
  }
}

// Ember's deck and discard pile on the left, Tide's on the right, and one
// battlefield between them. Ember plays in its top half and Tide in the
// bottom half (that's where bots put their cards).
function makeTable(base: Project, ember: Card[], tide: Card[]): TableState {
  const card = cardSize(base.template)
  const gap = 20
  const width = card.width * 6 + 4 * 7
  const height = (card.height + 8) * 2 + 8
  const zone: TableZone = {
    id: newId('zone'), name: 'Battlefield', x: card.width + gap * 2, y: gap, width, height, color: ZONE_COLORS[0],
  }
  const leftX = card.width / 2 + gap
  const rightX = zone.x + width + gap + card.width / 2
  const topY = gap + card.height / 2 + 4
  const bottomY = gap + height - card.height / 2 - 4
  const list = (cards: Card[]) => cards.map((c) => ({ cardId: c.id, count: COPIES }))
  const emberDeck = rebuildPile(makeDeck('Ember deck', leftX, topY, list(ember)))
  const tideDeck = rebuildPile(makeDeck('Tide deck', leftX, bottomY, list(tide)))
  const emberDiscard = { ...makeDeck('Ember discard', rightX, topY, []), faceUp: true }
  const tideDiscard = { ...makeDeck('Tide discard', rightX, bottomY, []), faceUp: true }
  return { zones: [zone], decks: [emberDeck, tideDeck, emberDiscard, tideDiscard], pieces: [], hand: [] }
}
