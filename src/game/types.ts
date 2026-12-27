// The "game setup" of a project: how your game is played, written as choices
// the app understands (instead of the free text of the Rules tab), so the
// Table tab can run setup and turns, pay costs, use card abilities and warn
// you when something breaks a rule.
//
// Nothing here is ever a hard block. The table always lets you do what you
// want; the game only does the bookkeeping and points out what looks wrong.

// Who an effect is for, seen from the player whose card or turn it is.
// "opponent" is the next player in turn order.
export type PlayerWho = 'you' | 'opponent' | 'each'

// Which card an effect changes: one you click on the table, or the card the
// ability is printed on.
export type CardChoice = 'chosen' | 'self'

// One building block of an ability, a setup or a phase, like "draw 2 cards".
// `kind` says which block it is; the other parts are its settings.
export type Effect =
  | { kind: 'draw'; count: number; who: PlayerWho }
  | { kind: 'discard'; count: number }
  // `from` (only for "set"): use the amount of another of the player's
  // resources instead of a fixed number, like "set Mana to your Crystals".
  | { kind: 'gain' | 'lose' | 'set'; resource: string; amount: number; who: PlayerWho; from?: string }
  | { kind: 'damage'; stat: string; amount: number; target: CardChoice }
  | { kind: 'buff'; stat: string; amount: number; target: CardChoice; untilEndOfTurn: boolean }
  | { kind: 'destroy' | 'bounce' | 'tap' | 'untap'; target: CardChoice }
  | { kind: 'untapAll' }
  | { kind: 'shuffle' }
  // This card and a card you choose deal damage to each other, each as much
  // as its attack (see Combat). Attacking another card is a fight too.
  | { kind: 'fight' }

export type EffectKind = Effect['kind']

// When an ability happens.
// - play: when the card goes from your hand onto the table
// - activate: whenever you press its button (and pay its cost)
// - turnStart: at the start of each of your turns, while it's on the table
// - destroyed: when a "destroy" effect (or damage) sends it to the discard pile
export type Trigger = 'play' | 'activate' | 'turnStart' | 'destroyed'

export type Ability = {
  id: string
  trigger: Trigger
  // Only for "activate": what using it costs.
  cost: number
  costResource: string
  tap: boolean
  effects: Effect[]
}

export type Player = {
  id: string
  name: string
  // The deck this player draws from and the pile their cards go to when
  // destroyed. Empty means "the first deck / the first face-up pile".
  deckId?: string
  discardId?: string
  // Who plays this seat: a person (empty) or one of the bots in game/bots.ts,
  // by its id, like "simple".
  bot?: string
  // Extra effects for just this player when a game starts, after everyone's
  // setup. Handy to make up for going second, like "draw 1 more card".
  setup?: Effect[]
}

// Something players have an amount of, like Life, Mana or Gold.
// `worth` is how many points one of it is worth to a bot (see bots.ts); empty
// means a guess.
export type Resource = { id: string; name: string; start: number; worth?: number }

// A number on a card, like Attack or Health, read from one of its fields.
// Damage and "change a stat" effects change it on the table.
export type Stat = { id: string; name: string; fieldId?: string; destroyAtZero: boolean }

export type Phase = { id: string; name: string; effects: Effect[] }

// Attacking, the way most fantasy card games do it: on your turn, each of
// your untapped cards with an attack stat may attack once. It taps and
// either hits the opponent (they lose that much of `lifeResource`) or fights
// one of their cards (both deal their attack as damage to the other's
// `healthStat`). The attacker picks; there's no blocking.
//
// The keywords are optional, by glossary keyword id:
// - guard: while you have an untapped Guard card, enemies must attack it.
// - flying: ignores Guard, and only cards with Flying can attack it.
// - swift: can attack the turn it was played (others wait a turn).
export type Combat = {
  attackStat: string
  healthStat: string
  lifeResource: string
  // Only in this phase (by id). Empty means any phase of your turn.
  phaseId?: string
  guardKeyword?: string
  flyingKeyword?: string
  swiftKeyword?: string
}

export type GameSetup = {
  players: Player[]
  resources: Resource[]
  stats: Stat[]
  // Which field holds a card's cost, and what it's paid with.
  costFieldId?: string
  costResource?: string
  // Limits. 0 means "no limit".
  handLimit: number
  drawsPerTurn: number
  playsPerTurn: number
  // What every player does once when a game starts, like "draw 5 cards".
  setup: Effect[]
  // The turn, in order. Each phase's effects happen as it starts.
  phases: Phase[]
  // Attacking (empty means cards don't attack).
  combat?: Combat
  // How you lose: when this resource drops to 0 or below (like Life), and/or
  // when you have to draw from an empty deck. The last player left wins.
  loseAtZero?: string
  loseOnEmptyDeck?: boolean
  // Show warnings when a rule is broken, and pay costs automatically.
  warnings: boolean
  autoPay: boolean
  // Abilities, by card id and by keyword id. A card has its own abilities
  // plus those of every keyword written on it.
  cardAbilities: Record<string, Ability[]>
  keywordAbilities: Record<string, Ability[]>
}

// ----- A game being played on the Table tab -----

// Where an effect comes from: a card (by its copy on the table), a phase or
// the setup. Used for the log ("Goblin: drew 2 cards") and for "this card".
// `attack` marks the fight of an attack, so the referee checks Guard and Flying.
export type Source = { copyId?: string; name: string; player: number; attack?: boolean }

// One effect waiting to happen. Effects are run one after another from a
// queue, so an effect can stop and wait for you to choose a card.
export type Job = { effect: Effect; source: Source }

// A game in progress. It's part of the table, so Undo works on it and it's
// saved with the project.
export type PlayState = {
  turn: number
  // Index into the setup's players: whose turn it is.
  active: number
  // Index into the setup's phases.
  phase: number
  // Each player's amounts, by resource id.
  resources: Record<string, number>[]
  // How many cards the active player drew and played by hand this turn.
  draws: number
  plays: number
  // What happened, newest last.
  log: string[]
  // Rules that look broken right now. Shown until you dismiss them or the
  // phase changes.
  warnings: string[]
  // Effects still to happen. When the first one needs you to pick a card,
  // the table waits for a click.
  queue: Job[]
  // Abilities used this turn, as "copy id:ability id". Bots use it so they
  // don't press the same free button forever.
  used?: string[]
  // Players who lost (by number), and the winner once the game is over.
  lost?: number[]
  winner?: number
}
