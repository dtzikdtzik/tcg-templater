import { describeEffect } from '../game/describe'
import {
  changeResource, dismissWarnings, endTurn, type GameContext, nextPhase, phaseName, playerName, skipChoice, startGame,
  stopGame, waitingFor,
} from '../game/engine'
import type { TableState } from './model'

type Props = {
  ctx: GameContext
  table: TableState
  changeTable: (update: (t: TableState) => TableState, mergeKey?: string) => void
}

// The strip above the table while you play with your Game tab setup: whose
// turn it is, the phases, everyone's resources, warnings and what the table
// is waiting for.
export function GameBar({ ctx, table, changeTable }: Props) {
  const play = table.play
  const { game } = ctx

  if (!play) {
    return (
      <div className="game-bar">
        <button type="button" className="primary" onClick={() => changeTable((t) => startGame(ctx, t))}
          title="Shuffles every deck, deals the starting hands and begins the first turn">
          ▶ Start a game
        </button>
        <span className="hint">
          {game.players.length} {game.players.length === 1 ? 'player' : 'players'}, {game.phases.length} phases, as set
          up on the Game tab. Starting puts every card back into its deck.
        </span>
      </div>
    )
  }

  const waiting = waitingFor(table)
  const phases = game.phases.length > 0 ? game.phases : [{ id: 'turn', name: 'Turn', effects: [] }]

  return (
    <div className="game-bar running">
      <div className="game-bar-row">
        <strong>Turn {play.turn} · {playerName(ctx, play.active)}</strong>
        <ol className="game-phases" aria-label="Phases">
          {phases.map((p, i) => (
            <li key={p.id} aria-current={i === play.phase ? 'step' : undefined}>{p.name}</li>
          ))}
        </ol>
        <span className="game-bar-buttons">
          <button type="button" className="primary" onClick={() => changeTable((t) => nextPhase(ctx, t))}>
            {play.phase + 1 < game.phases.length ? `Next: ${phaseName(ctx, play.phase + 1)} ▸` : 'End turn ▸'}
          </button>
          {play.phase + 1 < game.phases.length && (
            <button type="button" onClick={() => changeTable((t) => endTurn(ctx, t))}>End turn</button>
          )}
          <button type="button" onClick={() => changeTable(stopGame)} title="Stops the game; the cards stay where they are">
            Stop
          </button>
        </span>
      </div>

      {game.resources.length > 0 && (
        <div className="game-bar-row game-players">
          {game.players.map((player, i) => (
            <span key={player.id} className={i === play.active ? 'game-player active' : 'game-player'}>
              <span className="game-player-name">{playerName(ctx, i)}</span>
              {game.resources.map((r) => (
                <span key={r.id} className="game-counter">
                  {r.name}
                  <button type="button" aria-label={`Lower ${r.name}`}
                    onClick={() => changeTable((t) => changeResource(t, i, r.id, (n) => n - 1), `res:${i}:${r.id}`)}>−</button>
                  <b>{play.resources[i]?.[r.id] ?? 0}</b>
                  <button type="button" aria-label={`Raise ${r.name}`}
                    onClick={() => changeTable((t) => changeResource(t, i, r.id, (n) => n + 1), `res:${i}:${r.id}`)}>+</button>
                </span>
              ))}
            </span>
          ))}
        </div>
      )}

      {waiting && (
        <div className="game-bar-row game-waiting">
          <span>
            <strong>{waiting.source.name}:</strong>{' '}
            {waiting.effect.kind === 'discard'
              ? 'click a card in your hand to discard.'
              : `click a card on the table to ${describeEffect(waiting.effect, game, false, 'it')}.`}
          </span>
          <button type="button" onClick={() => changeTable((t) => skipChoice(ctx, t))}>Skip</button>
        </div>
      )}

      {play.warnings.length > 0 && (
        <div className="game-bar-row game-warnings" role="status">
          <ul>{play.warnings.map((w, i) => <li key={i}>⚠ {w}</li>)}</ul>
          <button type="button" className="icon-button" aria-label="Dismiss warnings"
            onClick={() => changeTable(dismissWarnings)}>✕</button>
        </div>
      )}

      <details className="game-log">
        <summary>Log ({play.log.length})</summary>
        <ol>{[...play.log].reverse().map((line, i) => <li key={i}>{line}</li>)}</ol>
      </details>
    </div>
  )
}
