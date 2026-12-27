import { useState } from 'react'
import { cardTitle, fieldElements } from '../project/cards'
import type { Project } from '../project/types'
import { newId } from '../rules/model'
import { BOTS } from './bots'
import { newAbility, starterGame } from './defaults'
import { describeAbility, TRIGGER_LABELS } from './describe'
import { EffectsEditor } from './EffectsEditor'
import { abilitiesOf, type GameContext } from './engine'
import type { Ability, Combat, GameSetup, Trigger } from './types'

type Props = {
  project: Project
  onChange: (update: (p: Project) => Project, mergeKey?: string) => void
  onOpenTable: () => void
}

type Page = { kind: 'setup' } | { kind: 'turns' } | { kind: 'card' | 'keyword'; id: string }

// The Game tab: how your game is played, as choices the Table can follow.
// Setup (players, resources, stats, limits), the turn's phases, and the
// abilities of cards and keywords.
export function GameView({ project, onChange, onOpenTable }: Props) {
  const { game, template, cards } = project
  const glossary = project.glossary ?? []
  const [page, setPage] = useState<Page>({ kind: 'setup' })

  if (!game) {
    return (
      <section className="table-empty">
        <h2>Teach the app your game</h2>
        <p>
          The Rules tab is for people to read. This tab is for the app: you describe how your game is played with
          menus (players, resources like Life or Mana, the phases of a turn, what each card does), and the Table tab
          then deals the starting hands, runs the turns, pays costs and carries out card abilities for you.
        </p>
        <p>
          It never stops you from doing something. If a move breaks one of your rules, the table shows a warning,
          and you decide.
        </p>
        <button type="button" className="primary" onClick={() => onChange((p) => ({ ...p, game: starterGame(p) }))}>
          Start with a basic game
        </button>
        <p className="hint">Two players, 20 Life, Mana that grows each turn and a starting hand of five. You can change all of it.</p>
      </section>
    )
  }

  const change = (update: (g: GameSetup) => GameSetup, mergeKey?: string) =>
    onChange((p) => (p.game ? { ...p, game: update(p.game) } : p), mergeKey && `game:${mergeKey}`)
  const ctx: GameContext = { game, template, cards, glossary }
  const countFor = (abilities?: Ability[]) => (abilities?.length ? ` (${abilities.length})` : '')

  return (
    <>
      <aside className="panel panel-left rules-contents">
        <h2>Game</h2>
        <ul className="rules-toc">
          <li><button type="button" aria-current={page.kind === 'setup'} onClick={() => setPage({ kind: 'setup' })}>Setup</button></li>
          <li><button type="button" aria-current={page.kind === 'turns'} onClick={() => setPage({ kind: 'turns' })}>Turns and phases</button></li>
        </ul>
        <h3>Card abilities</h3>
        {cards.length === 0 && <p className="hint">Make some cards first.</p>}
        <ul className="rules-toc">
          {cards.map((card, i) => (
            <li key={card.id}>
              <button type="button" aria-current={page.kind === 'card' && page.id === card.id}
                onClick={() => setPage({ kind: 'card', id: card.id })}>
                {cardTitle(template, card, i)}{countFor(game.cardAbilities[card.id])}
              </button>
            </li>
          ))}
        </ul>
        <h3>Keyword abilities</h3>
        {glossary.length === 0 && <p className="hint">Keywords you add on the Rules tab show up here.</p>}
        <ul className="rules-toc">
          {glossary.map((k) => (
            <li key={k.id}>
              <button type="button" aria-current={page.kind === 'keyword' && page.id === k.id}
                onClick={() => setPage({ kind: 'keyword', id: k.id })}>
                {k.name || 'Untitled'}{countFor(game.keywordAbilities[k.id])}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="primary" onClick={onOpenTable}>Play it on the Table</button>
      </aside>

      <main className="rules-main game-main">
        {page.kind === 'setup' && <SetupPage project={project} game={game} change={change} />}
        {page.kind === 'turns' && <TurnsPage game={game} change={change} />}
        {page.kind === 'card' && (() => {
          const index = cards.findIndex((c) => c.id === page.id)
          if (index === -1) return <p className="hint">That card was deleted.</p>
          const inherited = abilitiesOf(ctx, page.id).filter((a) => a.from)
          return (
            <AbilitiesPage title={cardTitle(template, cards[index], index)} game={game}
              abilities={game.cardAbilities[page.id] ?? []}
              onChange={(abilities, key) => change((g) => ({ ...g, cardAbilities: { ...g.cardAbilities, [page.id]: abilities } }), key)}
              note={inherited.length > 0 && (
                <div className="game-inherited">
                  <h3>From its keywords</h3>
                  <ul>
                    {inherited.map(({ ability, from }) => (
                      <li key={`${from}:${ability.id}`}><strong>{from}</strong>: {describeAbility(ability, game)}</li>
                    ))}
                  </ul>
                </div>
              )} />
          )
        })()}
        {page.kind === 'keyword' && (() => {
          const keyword = glossary.find((k) => k.id === page.id)
          if (!keyword) return <p className="hint">That keyword was deleted.</p>
          return (
            <AbilitiesPage title={keyword.name || 'Untitled keyword'} game={game}
              abilities={game.keywordAbilities[page.id] ?? []}
              onChange={(abilities, key) => change((g) => ({ ...g, keywordAbilities: { ...g.keywordAbilities, [page.id]: abilities } }), key)}
              note={<p className="hint">Every card with “{keyword.name}” in its text gets these abilities.</p>} />
          )
        })()}
      </main>
    </>
  )
}

type Change = (update: (g: GameSetup) => GameSetup, mergeKey?: string) => void

function SetupPage({ project, game, change }: { project: Project; game: GameSetup; change: Change }) {
  const decks = project.table?.decks ?? []
  const numberFields = fieldElements(project.template).filter((el) => el.type === 'text')
  const limit = (value: number, set: (n: number) => void, label: string, hint: string) => (
    <label className="field">
      <span>{label}</span>
      <input type="number" min={0} max={99} value={value}
        onChange={(e) => set(Math.max(0, Math.min(99, Math.round(Number(e.target.value) || 0))))} />
      <small className="hint">{hint}</small>
    </label>
  )
  const list = <T extends { id: string },>(items: T[], id: string, patch: Partial<T>) =>
    items.map((x) => (x.id === id ? { ...x, ...patch } : x))

  return (
    <div className="game-page">
      <h2>Setup</h2>

      <section className="game-section">
        <h3>Players</h3>
        {decks.length === 0 && <p className="hint">Set up the Table first to choose each player's deck.</p>}
        <table className="game-table">
          <thead><tr><th>Name</th><th>Played by</th><th>Draws from</th><th>Discards to</th><th /></tr></thead>
          <tbody>
            {game.players.map((player) => (
              <tr key={player.id}>
                <td><input value={player.name} aria-label="Player name"
                  onChange={(e) => change((g) => ({ ...g, players: list(g.players, player.id, { name: e.target.value }) }), `player:${player.id}`)} /></td>
                <td>
                  <select value={player.bot ?? ''} aria-label="Played by"
                    title={BOTS.find((b) => b.id === player.bot)?.about ?? 'A person, playing by hand'}
                    onChange={(e) => change((g) => ({ ...g, players: list(g.players, player.id, { bot: e.target.value || undefined }) }))}>
                    <option value="">A person</option>
                    {BOTS.map((b) => <option key={b.id} value={b.id}>Bot: {b.name}</option>)}
                  </select>
                </td>
                <td>
                  <select value={player.deckId ?? ''} aria-label="Deck"
                    onChange={(e) => change((g) => ({ ...g, players: list(g.players, player.id, { deckId: e.target.value || undefined }) }))}>
                    <option value="">First deck</option>
                    {decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </td>
                <td>
                  <select value={player.discardId ?? ''} aria-label="Discard pile"
                    onChange={(e) => change((g) => ({ ...g, players: list(g.players, player.id, { discardId: e.target.value || undefined }) }))}>
                    <option value="">First face-up pile</option>
                    {decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </td>
                <td>
                  <button type="button" className="icon-button" aria-label="Remove player" disabled={game.players.length <= 1}
                    onClick={() => change((g) => ({ ...g, players: g.players.filter((p) => p.id !== player.id) }))}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" disabled={game.players.length >= 6}
          onClick={() => change((g) => ({ ...g, players: [...g.players, { id: newId('player'), name: `Player ${g.players.length + 1}` }] }))}>
          + Player
        </button>
        {game.players.map((player) => (
          <details key={player.id} className="game-player-setup" open={(player.setup?.length ?? 0) > 0 || undefined}>
            <summary>Extra for {player.name || 'this player'} at the start{player.setup?.length ? ` (${player.setup.length})` : ''}</summary>
            <EffectsEditor effects={player.setup ?? []} game={game} cardEffects="none"
              onChange={(setup) => change((g) => ({ ...g, players: list(g.players, player.id, { setup: setup.length ? setup : undefined }) }))} />
            <p className="hint">Happens after everyone's setup below. Useful to make up for going first or second.</p>
          </details>
        ))}
        <p className="hint">One hand tray is shared: when the turn passes, the next player's hand slides in, like passing the table around.</p>
        <p className="hint">
          A bot plays its seat for you on the Table. <strong>Simple</strong> tries every move and keeps the one that leaves it
          best off; <strong>Random</strong> makes any move the rules allow. Bots follow your rules strictly: they only play
          cards they can pay for and stay within your limits. They're a starting point, not a strong opponent yet.
        </p>
      </section>

      <section className="game-section">
        <h3>Resources</h3>
        <p className="hint">Things every player has an amount of, like Life, Mana or Gold.</p>
        <table className="game-table">
          <thead><tr><th>Name</th><th>Start with</th><th title="How many points one of it is worth to a bot">Worth to bots</th><th /></tr></thead>
          <tbody>
            {game.resources.map((r) => (
              <tr key={r.id}>
                <td><input value={r.name} aria-label="Resource name"
                  onChange={(e) => change((g) => ({ ...g, resources: list(g.resources, r.id, { name: e.target.value }) }), `res:${r.id}`)} /></td>
                <td><input type="number" className="effect-number" value={r.start} aria-label="Starting amount"
                  onChange={(e) => change((g) => ({ ...g, resources: list(g.resources, r.id, { start: Math.round(Number(e.target.value) || 0) }) }), `res-start:${r.id}`)} /></td>
                <td><input type="number" className="effect-number" step={0.5} value={r.worth ?? ''} placeholder="guess"
                  aria-label="Worth to bots"
                  onChange={(e) => change((g) => ({ ...g, resources: list(g.resources, r.id, { worth: e.target.value === '' ? undefined : Number(e.target.value) }) }), `res-worth:${r.id}`)} /></td>
                <td><button type="button" className="icon-button" aria-label="Remove resource"
                  onClick={() => change((g) => ({ ...g, resources: g.resources.filter((x) => x.id !== r.id) }))}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" onClick={() => change((g) => ({ ...g, resources: [...g.resources, { id: newId('res'), name: 'Gold', start: 0 }] }))}>
          + Resource
        </button>
        <p className="hint">
          “Worth to bots” is how many points one of it means to a bot, compared with a card in hand (½) or on the table
          (about 1 to 4). Leave it empty for a guess. Something that refills every turn is worth 0.
        </p>
      </section>

      <section className="game-section">
        <h3>Costs and stats on cards</h3>
        <div className="game-row">
          <label className="field">
            <span>A card's cost is in</span>
            <select value={game.costFieldId ?? ''} onChange={(e) => change((g) => ({ ...g, costFieldId: e.target.value || undefined }))}>
              <option value="">(cards have no cost)</option>
              {numberFields.map((el) => <option key={el.id} value={el.id}>{el.field!.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>paid with</span>
            <select value={game.costResource ?? ''} onChange={(e) => change((g) => ({ ...g, costResource: e.target.value || undefined }))}>
              <option value="">(nothing)</option>
              {game.resources.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
        </div>
        <p className="hint">Stats are numbers printed on cards, like Attack or Health. Damage and “change a stat” effects change them on the table.</p>
        <table className="game-table">
          <thead><tr><th>Stat</th><th>Read from field</th><th>Destroyed at 0</th><th /></tr></thead>
          <tbody>
            {game.stats.map((s) => (
              <tr key={s.id}>
                <td><input value={s.name} aria-label="Stat name"
                  onChange={(e) => change((g) => ({ ...g, stats: list(g.stats, s.id, { name: e.target.value }) }), `stat:${s.id}`)} /></td>
                <td>
                  <select value={s.fieldId ?? ''} aria-label="Field"
                    onChange={(e) => change((g) => ({ ...g, stats: list(g.stats, s.id, { fieldId: e.target.value || undefined }) }))}>
                    <option value="">(starts at 0)</option>
                    {numberFields.map((el) => <option key={el.id} value={el.id}>{el.field!.name}</option>)}
                  </select>
                </td>
                <td><input type="checkbox" checked={s.destroyAtZero} aria-label="Destroyed when it reaches 0"
                  onChange={(e) => change((g) => ({ ...g, stats: list(g.stats, s.id, { destroyAtZero: e.target.checked }) }))} /></td>
                <td><button type="button" className="icon-button" aria-label="Remove stat"
                  onClick={() => change((g) => ({ ...g, stats: g.stats.filter((x) => x.id !== s.id) }))}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" onClick={() => change((g) => ({ ...g, stats: [...g.stats, { id: newId('stat'), name: 'Defense', destroyAtZero: false }] }))}>
          + Stat
        </button>
      </section>

      <CombatSection project={project} game={game} change={change} />

      <section className="game-section">
        <h3>Limits</h3>
        <div className="game-row">
          {limit(game.handLimit, (n) => change((g) => ({ ...g, handLimit: n }), 'hand'), 'Most cards in hand', 'At the end of your turn. 0 = no limit.')}
          {limit(game.drawsPerTurn, (n) => change((g) => ({ ...g, drawsPerTurn: n }), 'draws'), 'Extra draws per turn', 'Drawing by hand, not from effects. 0 = no limit.')}
          {limit(game.playsPerTurn, (n) => change((g) => ({ ...g, playsPerTurn: n }), 'plays'), 'Cards played per turn', 'From your hand onto the table. 0 = no limit.')}
        </div>
      </section>

      <section className="game-section">
        <h3>At the start of a game, each player…</h3>
        <EffectsEditor effects={game.setup} game={game} cardEffects="none"
          onChange={(setup) => change((g) => ({ ...g, setup }))} />
        <p className="hint">Before this, every deck is shuffled and resources are set to their starting amounts.</p>
      </section>

      <section className="game-section">
        <h3>Referee</h3>
        <label className="toggle">
          <input type="checkbox" checked={game.warnings} onChange={(e) => change((g) => ({ ...g, warnings: e.target.checked }))} />
          Warn me when a move breaks a rule
        </label>
        <label className="toggle">
          <input type="checkbox" checked={game.autoPay} onChange={(e) => change((g) => ({ ...g, autoPay: e.target.checked }))} />
          Pay a card's cost when it's played
        </label>
      </section>
    </div>
  )
}

function TurnsPage({ game, change }: { game: GameSetup; change: Change }) {
  const setPhases = (update: (p: GameSetup['phases']) => GameSetup['phases'], key?: string) =>
    change((g) => ({ ...g, phases: update(g.phases) }), key)
  return (
    <div className="game-page">
      <h2>Turns and phases</h2>
      <p className="hint">
        A turn goes through these phases in order. Each phase's effects happen as it starts; the rest of the phase is
        yours to play. The first phase is the start of the turn, when “at the start of your turn” abilities go off too.
      </p>
      {game.phases.map((phase, i) => (
        <section key={phase.id} className="game-section">
          <div className="game-phase-header">
            <span className="game-phase-number">{i + 1}</span>
            <input value={phase.name} aria-label="Phase name"
              onChange={(e) => setPhases((ps) => ps.map((p) => (p.id === phase.id ? { ...p, name: e.target.value } : p)), `phase:${phase.id}`)} />
            <button type="button" className="icon-button" disabled={i === 0} aria-label="Move up"
              onClick={() => setPhases((ps) => {
                const next = [...ps]
                ;[next[i - 1], next[i]] = [next[i], next[i - 1]]
                return next
              })}>↑</button>
            <button type="button" className="icon-button" aria-label="Remove phase"
              onClick={() => setPhases((ps) => ps.filter((p) => p.id !== phase.id))}>✕</button>
          </div>
          <EffectsEditor effects={phase.effects} game={game} cardEffects="chosen"
            onChange={(effects) => setPhases((ps) => ps.map((p) => (p.id === phase.id ? { ...p, effects } : p)))} />
        </section>
      ))}
      <button type="button" onClick={() => setPhases((ps) => [...ps, { id: newId('phase'), name: `Phase ${ps.length + 1}`, effects: [] }])}>
        + Phase
      </button>
    </div>
  )
}

function AbilitiesPage({ title, game, abilities, onChange, note }: {
  title: string
  game: GameSetup
  abilities: Ability[]
  onChange: (abilities: Ability[], mergeKey?: string) => void
  note?: React.ReactNode
}) {
  const set = (id: string, patch: Partial<Ability>, key?: string) =>
    onChange(abilities.map((a) => (a.id === id ? { ...a, ...patch } : a)), key)
  return (
    <div className="game-page">
      <h2>{title}</h2>
      {note}
      {abilities.length === 0 && <p className="hint">No abilities yet. Most cards need none: the table works fine without them.</p>}
      {abilities.map((ability) => (
        <section key={ability.id} className="game-section">
          <div className="game-row">
            <label className="field">
              <span>When</span>
              <select value={ability.trigger} onChange={(e) => set(ability.id, { trigger: e.target.value as Trigger })}>
                {(Object.keys(TRIGGER_LABELS) as Trigger[]).map((t) => <option key={t} value={t}>{TRIGGER_LABELS[t]}</option>)}
              </select>
            </label>
            {ability.trigger === 'activate' && (
              <>
                <label className="field">
                  <span>Cost</span>
                  <input type="number" className="effect-number" min={0} max={99} value={ability.cost}
                    onChange={(e) => set(ability.id, { cost: Math.max(0, Math.round(Number(e.target.value) || 0)) }, `cost:${ability.id}`)} />
                </label>
                <label className="field">
                  <span>of</span>
                  <select value={ability.costResource} onChange={(e) => set(ability.id, { costResource: e.target.value })}>
                    {game.resources.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </label>
                <label className="toggle">
                  <input type="checkbox" checked={ability.tap} onChange={(e) => set(ability.id, { tap: e.target.checked })} />
                  and tap it
                </label>
              </>
            )}
            <button type="button" className="icon-button game-remove" aria-label="Remove ability"
              onClick={() => onChange(abilities.filter((a) => a.id !== ability.id))}>✕</button>
          </div>
          <EffectsEditor effects={ability.effects} game={game} cardEffects="all"
            onChange={(effects) => set(ability.id, { effects })} />
          <p className="game-summary">{describeAbility(ability, game)}</p>
        </section>
      ))}
      <button type="button" onClick={() => onChange([...abilities, newAbility(game)])}>+ Ability</button>
    </div>
  )
}

// Attacking and how a game is won.
function CombatSection({ project, game, change }: { project: Project; game: GameSetup; change: Change }) {
  const combat = game.combat
  const glossary = project.glossary ?? []
  const setCombat = (patch: Partial<Combat>) => change((g) => (g.combat ? { ...g, combat: { ...g.combat, ...patch } } : g))
  const pick = (value: string | undefined, options: { id: string; name: string }[], onPick: (id?: string) => void,
    label: string, none: string) => (
    <label className="field">
      <span>{label}</span>
      <select value={value ?? ''} onChange={(e) => onPick(e.target.value || undefined)}>
        <option value="">{none}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>
  )
  return (
    <section className="game-section">
      <h3>Attacking and winning</h3>
      <label className="toggle">
        <input type="checkbox" checked={!!combat} disabled={game.stats.length === 0 || game.resources.length === 0}
          onChange={(e) => change((g) => ({
            ...g,
            combat: e.target.checked ? {
              attackStat: g.stats[0].id, healthStat: (g.stats.find((s) => s.destroyAtZero) ?? g.stats[0]).id,
              lifeResource: g.loseAtZero ?? g.resources[0].id,
            } : undefined,
          }))} />
        Cards attack
      </label>
      {combat && (
        <>
          <p className="hint">
            On your turn, each untapped card with a number in its attack box may attack once: it taps, then either hits
            the opponent or fights one of their cards (both deal their attack to the other). The attacker picks.
          </p>
          <div className="game-row">
            {pick(combat.attackStat, game.stats, (id) => id && setCombat({ attackStat: id }), 'Attack with', '(pick a stat)')}
            {pick(combat.healthStat, game.stats, (id) => id && setCombat({ healthStat: id }), 'Damage goes to', '(pick a stat)')}
            {pick(combat.lifeResource, game.resources, (id) => id && setCombat({ lifeResource: id }), 'Hitting a player takes their', '(pick a resource)')}
            {pick(combat.phaseId, game.phases, (id) => setCombat({ phaseId: id }), 'Only in phase', 'Any phase')}
          </div>
          <p className="hint">Keywords from the Rules tab's glossary that change attacks (optional):</p>
          <div className="game-row">
            {pick(combat.guardKeyword, glossary, (id) => setCombat({ guardKeyword: id }), 'Guard: must be attacked first', '(none)')}
            {pick(combat.flyingKeyword, glossary, (id) => setCombat({ flyingKeyword: id }), 'Flying: ignores Guard, only flyers attack it', '(none)')}
            {pick(combat.swiftKeyword, glossary, (id) => setCombat({ swiftKeyword: id }), 'Swift: attacks the turn it is played', '(none)')}
          </div>
        </>
      )}
      <div className="game-row">
        {pick(game.loseAtZero, game.resources, (id) => change((g) => ({ ...g, loseAtZero: id })), 'A player loses at 0', '(nobody does)')}
        <label className="toggle">
          <input type="checkbox" checked={!!game.loseOnEmptyDeck}
            onChange={(e) => change((g) => ({ ...g, loseOnEmptyDeck: e.target.checked }))} />
          …or when they must draw from an empty deck
        </label>
      </div>
      <p className="hint">The last player left wins. Bots play to win.</p>
    </section>
  )
}
