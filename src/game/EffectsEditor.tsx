import { defaultEffect } from './defaults'
import { describeEffects, EFFECT_LABELS } from './describe'
import type { CardChoice, Effect, EffectKind, GameSetup, PlayerWho } from './types'

type Props = {
  effects: Effect[]
  onChange: (effects: Effect[]) => void
  game: GameSetup
  // Setup and phases have no card of their own, and setup can't wait for you
  // to pick a card, so they offer fewer kinds of effect.
  cardEffects: 'all' | 'chosen' | 'none'
}

// Effects that work on one card on the table.
const CARD_KINDS: EffectKind[] = ['damage', 'buff', 'destroy', 'bounce', 'tap', 'untap', 'fight']
const OTHER_KINDS: EffectKind[] = ['draw', 'discard', 'gain', 'lose', 'set', 'untapAll', 'shuffle']

// A list of effects, built from menus: "Draw cards · 2 · you". Each row is
// one building block; they happen from top to bottom.
export function EffectsEditor({ effects, onChange, game, cardEffects }: Props) {
  const kinds = cardEffects === 'none' ? OTHER_KINDS.filter((k) => k !== 'discard') : [...OTHER_KINDS, ...CARD_KINDS]
  const set = (i: number, effect: Effect) => onChange(effects.map((e, j) => (j === i ? effect : e)))
  const remove = (i: number) => onChange(effects.filter((_, j) => j !== i))
  const moveUp = (i: number) => {
    if (i === 0) return
    const next = [...effects]
    ;[next[i - 1], next[i]] = [next[i], next[i - 1]]
    onChange(next)
  }

  return (
    <div className="effects">
      {effects.length === 0 && <p className="hint">Nothing happens yet. Add an effect below.</p>}
      <ol className="effect-list">
        {effects.map((effect, i) => (
          <li key={i} className="effect-row">
            <select value={effect.kind} aria-label="What happens"
              onChange={(e) => set(i, defaultEffect(e.target.value as EffectKind, game))}>
              {kinds.map((k) => (
                <option key={k} value={k} disabled={((k === 'damage' || k === 'buff') && game.stats.length === 0)
                  || (k === 'fight' && (!game.combat || cardEffects !== 'all'))}>
                  {EFFECT_LABELS[k]}
                </option>
              ))}
            </select>
            <EffectSettings effect={effect} game={game} onChange={(e) => set(i, e)} allowSelf={cardEffects === 'all'} />
            <span className="effect-buttons">
              <button type="button" className="icon-button" onClick={() => moveUp(i)} disabled={i === 0}
                aria-label="Move up" title="Happens earlier">↑</button>
              <button type="button" className="icon-button" onClick={() => remove(i)} aria-label="Remove" title="Remove">✕</button>
            </span>
          </li>
        ))}
      </ol>
      <div className="effect-footer">
        <button type="button" onClick={() => onChange([...effects, defaultEffect('draw', game)])}>+ Effect</button>
        {effects.length > 0 && <span className="hint">Reads as: {describeEffects(effects, game)}.</span>}
      </div>
    </div>
  )
}

function EffectSettings({ effect, game, onChange, allowSelf }: {
  effect: Effect
  game: GameSetup
  onChange: (effect: Effect) => void
  allowSelf: boolean
}) {
  const number = (value: number, change: (n: number) => void, label: string, min = 0) => (
    <input type="number" className="effect-number" min={min} max={99} value={value} aria-label={label}
      onChange={(e) => change(Math.max(min, Math.min(99, Math.round(Number(e.target.value) || 0))))} />
  )
  const who = (value: PlayerWho, change: (w: PlayerWho) => void) => (
    <select value={value} aria-label="Who" onChange={(e) => change(e.target.value as PlayerWho)}>
      <option value="you">you</option>
      <option value="opponent">your opponent</option>
      <option value="each">each player</option>
    </select>
  )
  const target = (value: CardChoice, change: (t: CardChoice) => void) => (
    <select value={allowSelf ? value : 'chosen'} aria-label="Which card" onChange={(e) => change(e.target.value as CardChoice)}>
      <option value="chosen">a card you choose</option>
      {allowSelf && <option value="self">this card</option>}
    </select>
  )
  const resource = (value: string, change: (id: string) => void) => (
    <select value={value} aria-label="Resource" onChange={(e) => change(e.target.value)}>
      {game.resources.length === 0 && <option value="">(add a resource first)</option>}
      {game.resources.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
    </select>
  )
  const stat = (value: string, change: (id: string) => void) => (
    <select value={value} aria-label="Stat" onChange={(e) => change(e.target.value)}>
      {game.stats.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
    </select>
  )

  switch (effect.kind) {
    case 'draw':
      return <>{number(effect.count, (count) => onChange({ ...effect, count }), 'How many', 1)} {who(effect.who, (w) => onChange({ ...effect, who: w }))}</>
    case 'discard':
      return number(effect.count, (count) => onChange({ ...effect, count }), 'How many', 1)
    case 'set':
      return (
        <>
          {resource(effect.resource, (r) => onChange({ ...effect, resource: r }))}
          {who(effect.who, (w) => onChange({ ...effect, who: w }))}
          <span className="hint">to</span>
          <select value={effect.from ?? ''} aria-label="Set to"
            title="A fixed number, or the amount of another of the player's resources"
            onChange={(e) => onChange({ ...effect, from: e.target.value || undefined })}>
            <option value="">a number</option>
            {game.resources.filter((r) => r.id !== effect.resource).map((r) => <option key={r.id} value={r.id}>their {r.name}</option>)}
          </select>
          {effect.from === undefined && number(effect.amount, (amount) => onChange({ ...effect, amount }), 'Amount')}
        </>
      )
    case 'gain':
    case 'lose':
      return (
        <>
          {number(effect.amount, (amount) => onChange({ ...effect, amount }), 'Amount')}
          {resource(effect.resource, (r) => onChange({ ...effect, resource: r }))}
          {who(effect.who, (w) => onChange({ ...effect, who: w }))}
        </>
      )
    case 'damage':
      return (
        <>
          {number(effect.amount, (amount) => onChange({ ...effect, amount }), 'Amount')}
          <span className="hint">to</span>
          {stat(effect.stat, (s) => onChange({ ...effect, stat: s }))}
          <span className="hint">of</span>
          {target(effect.target, (t) => onChange({ ...effect, target: t }))}
        </>
      )
    case 'buff':
      return (
        <>
          {number(effect.amount, (amount) => onChange({ ...effect, amount }), 'Amount (negative to lower it)', -99)}
          {stat(effect.stat, (s) => onChange({ ...effect, stat: s }))}
          <span className="hint">of</span>
          {target(effect.target, (t) => onChange({ ...effect, target: t }))}
          <label className="toggle">
            <input type="checkbox" checked={effect.untilEndOfTurn}
              onChange={(e) => onChange({ ...effect, untilEndOfTurn: e.target.checked })} />
            this turn only
          </label>
        </>
      )
    case 'destroy':
    case 'bounce':
    case 'tap':
    case 'untap':
      return target(effect.target, (t) => onChange({ ...effect, target: t }))
    case 'fight':
      return <span className="hint">with a card you choose (needs Combat on the Setup page)</span>
    case 'untapAll':
    case 'shuffle':
      return null
  }
}
