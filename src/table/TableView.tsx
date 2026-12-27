import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { cardSize } from '../editor/card'
import type { Asset } from '../library/types'
import { cardTitle } from '../project/cards'
import type { Project } from '../project/types'
import { describeAbility } from '../game/describe'
import { botFor } from '../game/bots'
import {
  abilitiesOf, activate, attackCard, attackPlayer, cantAttack, choose, costOf, drewByHand, type GameContext, isFighter,
  hasNumber, isOver, playedFromHand, playerName, resourceName, statValue, waitingFor,
} from '../game/engine'
import { useShortcuts, withKeys } from '../shortcuts'
import { GameBar } from './GameBar'
import {
  type CardSource, type CardTarget, changeDeck, changePiece, changeZone, draw, listChanged, makeDeck, moveCard,
  newTableId, rebuildPile, removeDeck, resetAll, resetDeck, shuffled, starterTable, type TablePiece, type TableState, type TableZone,
  withoutMissingCards, ZONE_COLORS,
} from './model'
import { tableShortcuts } from './shortcuts'
import { type Press, TableCanvas, type View } from './TableCanvas'
import { useCardImages } from './useCardImages'

type Props = {
  project: Project
  onChange: (update: (p: Project) => Project, mergeKey?: string) => void
  assetsById: Map<string, Asset>
  onEditCard: (cardId: string) => void
}

// What's selected: a card on the table or in your hand, a deck, or a zone.
type Selection = { kind: 'piece' | 'hand' | 'deck' | 'zone'; id: string } | null

type Point = { x: number; y: number }

// A press that's still held down. It turns into a drag once the pointer
// moves a few pixels; let go before that and it counts as a click.
type Gesture = { start: Point; moved: boolean } & (
  | {
    kind: 'card'
    source: CardSource
    cardId: string
    faceDown: boolean
    tapped: boolean
    // Where on the card you grabbed it, in mm from its centre, so it
    // doesn't jump to be centred under the pointer.
    grab: Point
  }
  | { kind: 'pan'; view: View; select: Selection }
  | { kind: 'zone'; zone: TableZone; resize: boolean }
  | { kind: 'deck'; id: string; from: Point }
)

// How far (in screen pixels) a press must move to count as a drag.
const DRAG_THRESHOLD = 4
const MIN_SCALE = 0.5
const MAX_SCALE = 12
const DOUBLE_CLICK_MS = 350

// The Table tab: lay your cards out the way they'd sit on a real table.
export function TableView({ project, onChange, assetsById, onEditCard }: Props) {
  const { template, cards } = project
  const card = cardSize(template)
  const pictures = useCardImages(template, cards, assetsById)
  // Copies of deleted cards are quietly left out.
  const table = project.table && withoutMissingCards(project.table, cards)

  const changeTable = useCallback((update: (t: TableState) => TableState, mergeKey?: string) =>
    onChange((p) => (p.table ? { ...p, table: update(withoutMissingCards(p.table, p.cards)) } : p),
      mergeKey && `table:${mergeKey}`), [onChange])

  // With a game setup (the Game tab), the table can run a game: it counts
  // draws and plays, pays costs and carries out abilities. These two wrap a
  // change so that happens only while a game is running.
  const ctx: GameContext | null = project.game
    ? { game: project.game, template, cards, glossary: project.glossary ?? [] } : null
  const afterDraw = (t: TableState) => (ctx && t.play ? drewByHand(ctx, t) : t)
  const afterPlay = (t: TableState, copyId: string) => (ctx && t.play ? playedFromHand(ctx, t, copyId) : t)
  const waiting = table && waitingFor(table)

  const [selection, setSelection] = useState<Selection>(null)
  const [hovered, setHovered] = useState<string | null>(null)

  // ----- Size and position of the view -----

  const boxRef = useRef<HTMLDivElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [view, setView] = useState<View>({ x: 40, y: 40, scale: 2 })
  const hasTable = table !== undefined
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const observer = new ResizeObserver(() => setSize({ width: box.clientWidth, height: box.clientHeight }))
    observer.observe(box)
    return () => observer.disconnect()
  }, [hasTable])

  // Zooms so everything on the table fits on screen.
  const fit = useCallback(() => {
    if (!table || size.width === 0) return
    const boxes = [
      ...table.zones.map((z) => ({ left: z.x, top: z.y - 8, right: z.x + z.width, bottom: z.y + z.height })),
      ...[...table.decks, ...table.pieces].map((d) => ({
        left: d.x - card.height / 2, top: d.y - card.height / 2 - 10, right: d.x + card.height / 2, bottom: d.y + card.height / 2,
      })),
    ]
    if (boxes.length === 0) return
    const left = Math.min(...boxes.map((b) => b.left))
    const top = Math.min(...boxes.map((b) => b.top))
    const right = Math.max(...boxes.map((b) => b.right))
    const bottom = Math.max(...boxes.map((b) => b.bottom))
    const margin = 24
    const scale = clamp(Math.min((size.width - margin * 2) / (right - left), (size.height - margin * 2) / (bottom - top)),
      MIN_SCALE, MAX_SCALE)
    setView({
      scale,
      x: (size.width - (right - left) * scale) / 2 - left * scale,
      y: (size.height - (bottom - top) * scale) / 2 - top * scale,
    })
  }, [table, size.width, size.height, card.height])

  // Fit once, the first time the tab knows how big it is.
  const fitted = useRef(false)
  useEffect(() => {
    if (fitted.current || size.width === 0 || !table) return
    fitted.current = true
    fit()
  }, [fit, size.width, table])

  // Zooms by `factor`, keeping the point under (sx, sy) on screen still.
  const zoomAt = (factor: number, sx = size.width / 2, sy = size.height / 2) =>
    setView((v) => {
      const scale = clamp(v.scale * factor, MIN_SCALE, MAX_SCALE)
      const k = scale / v.scale
      return { scale, x: sx - (sx - v.x) * k, y: sy - (sy - v.y) * k }
    })

  // Screen position (like a mouse event's clientX/Y) to mm on the table.
  const toTable = (client: Point): Point | null => {
    const rect = boxRef.current?.getBoundingClientRect()
    if (!rect || client.x < rect.left || client.x > rect.right || client.y < rect.top || client.y > rect.bottom) return null
    return { x: (client.x - rect.left - view.x) / view.scale, y: (client.y - rect.top - view.y) / view.scale }
  }

  // ----- Pressing, dragging and dropping -----

  const [gesture, setGestureState] = useState<Gesture | null>(null)
  // The same, in a ref, so the page-wide listeners below see a new press
  // straight away, even before React has drawn it.
  const gestureRef = useRef<Gesture | null>(null)
  const setGesture = (g: Gesture | null) => {
    gestureRef.current = g
    setGestureState(g)
  }
  const [pointer, setPointer] = useState<Point>({ x: 0, y: 0 })
  // Where the card being dragged would land right now (worked out as the
  // pointer moves, since it needs to measure things on the page).
  const [target, setTarget] = useState<CardTarget | null>(null)
  const lastClick = useRef<{ id: string; at: number } | null>(null)

  const isDoubleClick = (id: string) => {
    const now = Date.now()
    const double = lastClick.current?.id === id && now - lastClick.current.at < DOUBLE_CLICK_MS
    lastClick.current = double ? null : { id, at: now }
    return double
  }

  function onPress(press: Press, e: PointerEvent) {
    if (!table || e.button > 0) return
    const start = { x: e.clientX, y: e.clientY }
    setPointer(start)
    const at = toTable(start) ?? { x: 0, y: 0 }
    const base = { start, moved: false }
    if (press.kind === 'piece') {
      const piece = table.pieces.find((p) => p.id === press.id)
      if (!piece) return
      setGesture({ ...base, kind: 'card', source: { kind: 'piece', id: piece.id }, cardId: piece.cardId,
        faceDown: piece.faceDown, tapped: piece.tapped, grab: { x: at.x - piece.x, y: at.y - piece.y } })
    } else if (press.kind === 'deck') {
      const deck = table.decks.find((d) => d.id === press.id)
      if (!deck) return
      const top = deck.pile[deck.pile.length - 1]
      if (press.handle === 'pile' && top) {
        setGesture({ ...base, kind: 'card', source: { kind: 'pileTop', deckId: deck.id }, cardId: top.cardId,
          faceDown: !deck.faceUp, tapped: false, grab: { x: at.x - deck.x, y: at.y - deck.y } })
      } else {
        setGesture({ ...base, kind: 'deck', id: deck.id, from: { x: deck.x, y: deck.y } })
      }
    } else if (press.kind === 'zone' && press.handle !== 'body') {
      const zone = table.zones.find((z) => z.id === press.id)
      if (zone) setGesture({ ...base, kind: 'zone', zone, resize: press.handle === 'resize' })
    } else {
      // The empty table, or the inside of a zone: drag to look around.
      setGesture({ ...base, kind: 'pan', view, select: press.kind === 'zone' ? { kind: 'zone', id: press.id } : null })
    }
  }

  function onHandPress(id: string, e: React.PointerEvent<HTMLElement>) {
    if (e.button > 0) return
    const copy = table?.hand.find((c) => c.id === id)
    if (!copy) return
    // Where you grabbed the little card, as mm from the middle of a full-size one.
    const rect = e.currentTarget.getBoundingClientRect()
    const grab = {
      x: ((e.clientX - rect.left) / rect.width - 0.5) * card.width,
      y: ((e.clientY - rect.top) / rect.height - 0.5) * card.height,
    }
    const start = { x: e.clientX, y: e.clientY }
    setPointer(start)
    setGesture({ start, moved: false, kind: 'card', source: { kind: 'hand', id }, cardId: copy.cardId,
      faceDown: false, tapped: false, grab })
  }

  // Where a dragged card would land if you let go at `client`.
  function dropTarget(client: Point, g: Extract<Gesture, { kind: 'card' }>): CardTarget | null {
    const hand = handRef.current
    const handRect = hand?.getBoundingClientRect()
    if (hand && handRect && client.y >= handRect.top && client.x >= handRect.left && client.x <= handRect.right) {
      // In front of the first card whose middle is right of the pointer.
      const items = [...hand.querySelectorAll<HTMLElement>('[data-copy]')]
        .filter((el) => g.source.kind !== 'hand' || el.dataset.copy !== g.source.id)
      const index = items.findIndex((el) => {
        const r = el.getBoundingClientRect()
        return client.x < r.left + r.width / 2
      })
      return { kind: 'hand', index: index === -1 ? items.length : index }
    }
    const at = toTable(client)
    if (!at || !table) return null
    const deck = table.decks.find((d) => Math.abs(at.x - d.x) <= card.width / 2 && Math.abs(at.y - d.y) <= card.height / 2)
    if (deck && !(g.source.kind === 'pileTop' && g.source.deckId === deck.id)) return { kind: 'pile', deckId: deck.id }
    return { kind: 'table', x: at.x - g.grab.x, y: at.y - g.grab.y }
  }

  // While something is held down, follow the pointer anywhere on the page.
  // The listeners are added once; they call the newest version of these
  // functions through a ref, because the functions change on every render.
  const handlers = useRef({ move: (_e: PointerEvent) => {}, up: (_e: PointerEvent) => {} })
  useEffect(() => {
    handlers.current.move = (e) => {
      const g = gestureRef.current
      if (!g) return
      const p = { x: e.clientX, y: e.clientY }
      setPointer(p)
      setTarget(g.kind === 'card' ? dropTarget(p, g) : null)
      if (!g.moved && Math.hypot(p.x - g.start.x, p.y - g.start.y) > DRAG_THRESHOLD) setGesture({ ...g, moved: true })
      if (g.kind === 'pan') setView({ ...g.view, x: g.view.x + p.x - g.start.x, y: g.view.y + p.y - g.start.y })
    }
    handlers.current.up = (e) => {
      const g = gestureRef.current
      if (!g) return
      setGesture(null)
      setTarget(null)
      if (e.type === 'pointerup') finish(g, { x: e.clientX, y: e.clientY })
    }
  })
  useEffect(() => {
    const move = (e: PointerEvent) => handlers.current.move(e)
    const up = (e: PointerEvent) => handlers.current.up(e)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])

  // Let go: a click, or the end of a drag.
  function finish(g: Gesture, client: Point) {
    const dx = (client.x - g.start.x) / view.scale
    const dy = (client.y - g.start.y) / view.scale
    if (g.kind === 'card') {
      const src = g.source
      // The game is waiting for you to pick a card: this click is the pick.
      if (!g.moved && waiting && ctx && src.kind !== 'pileTop' && (src.kind === 'hand') === (waiting.effect.kind === 'discard')) {
        changeTable((t) => choose(ctx, t, src.id))
        return
      }
      if (!g.moved) {
        if (src.kind === 'pileTop') {
          // Clicking a pile draws its top card.
          changeTable((t) => afterDraw(draw(t, src.deckId)))
          setSelection({ kind: 'deck', id: src.deckId })
        } else if (src.kind === 'piece') {
          setSelection({ kind: 'piece', id: src.id })
          if (isDoubleClick(src.id)) changeTable((t) => changePiece(t, src.id, { faceDown: !g.faceDown }))
        } else {
          setSelection({ kind: 'hand', id: src.id })
          if (isDoubleClick(src.id)) playToTable(src.id)
        }
        return
      }
      const target = dropTarget(client, g)
      if (!target) return
      changeTable((t) => {
        const moved = moveCard(t, src, target)
        if (src.kind === 'hand' && target.kind === 'table') return afterPlay(moved, src.id)
        if (src.kind === 'pileTop' && target.kind === 'hand') return afterDraw(moved)
        return moved
      })
      if (target.kind === 'table') {
        // A card taken off a pile or out of your hand gets a new id only in
        // spirit: it's the same copy, so keep it selected.
        const copyId = src.kind === 'pileTop'
          ? table?.decks.find((d) => d.id === src.deckId)?.pile.at(-1)?.id : src.id
        if (copyId) setSelection({ kind: 'piece', id: copyId })
      } else if (target.kind === 'hand' && src.kind !== 'pileTop') {
        setSelection({ kind: 'hand', id: src.id })
      }
    } else if (g.kind === 'pan') {
      if (!g.moved) setSelection(g.select)
    } else if (g.kind === 'zone') {
      setSelection({ kind: 'zone', id: g.zone.id })
      if (g.moved) changeTable((t) => changeZone(t, g.zone.id, zoneAfter(g.zone, g.resize, dx, dy)))
    } else if (g.kind === 'deck') {
      setSelection({ kind: 'deck', id: g.id })
      if (g.moved) changeTable((t) => changeDeck(t, g.id, { x: g.from.x + dx, y: g.from.y + dy }))
    }
  }

  // ----- Actions (buttons and keys) -----

  // Plays a card from your hand to the middle of what you can see.
  function playToTable(copyId: string) {
    const at = { x: (size.width / 2 - view.x) / view.scale, y: (size.height / 2 - view.y) / view.scale }
    changeTable((t) => afterPlay(moveCard(t, { kind: 'hand', id: copyId }, { kind: 'table', ...at }), copyId))
    setSelection({ kind: 'piece', id: copyId })
  }

  const selectedPiece = selection?.kind === 'piece' ? table?.pieces.find((p) => p.id === selection.id) : undefined
  const selectedHand = selection?.kind === 'hand' ? table?.hand.find((c) => c.id === selection.id) : undefined
  const selectedDeck = selection?.kind === 'deck' ? table?.decks.find((d) => d.id === selection.id) : undefined
  const selectedZone = selection?.kind === 'zone' ? table?.zones.find((z) => z.id === selection.id) : undefined
  // The deck that "Draw" and "Shuffle" use: the selected one, or the first face-down one.
  const mainDeck = selectedDeck ?? table?.decks.find((d) => !d.faceUp) ?? table?.decks[0]

  const flip = () => selectedPiece && changeTable((t) => changePiece(t, selectedPiece.id, { faceDown: !selectedPiece.faceDown }))
  const tap = () => selectedPiece && changeTable((t) => changePiece(t, selectedPiece.id, { tapped: !selectedPiece.tapped }))
  const toHand = () => {
    if (!selectedPiece) return
    changeTable((t) => moveCard(t, { kind: 'piece', id: selectedPiece.id }, { kind: 'hand', index: t.hand.length }))
    setSelection({ kind: 'hand', id: selectedPiece.id })
  }
  const toDeck = (deckId: string) => {
    const source: CardSource | null = selectedPiece ? { kind: 'piece', id: selectedPiece.id }
      : selectedHand ? { kind: 'hand', id: selectedHand.id } : null
    if (source) changeTable((t) => moveCard(t, source, { kind: 'pile', deckId }))
    setSelection(null)
  }
  const drawFrom = (deckId?: string) => deckId && changeTable((t) => afterDraw(draw(t, deckId)))
  const shuffle = (deckId?: string) => {
    const deck = table?.decks.find((d) => d.id === deckId)
    // Shuffled here, outside the change, so Undo and Redo bring back the same order.
    if (deck) {
      const pile = shuffled(deck.pile)
      changeTable((t) => changeDeck(t, deck.id, { pile }))
    }
  }

  useShortcuts(tableShortcuts({
    flip, tap, toHand,
    draw: () => drawFrom(mainDeck?.id),
    shuffle: () => shuffle(mainDeck?.id),
  }))

  // ----- Setting up -----

  if (!table) {
    return (
      <section className="table-empty">
        <h2>Try your game on a table</h2>
        <p>
          Lay your cards out the way they'd sit on a real table before you print anything: make decks from your
          cards, draw a hand, and play cards into zones you draw yourself.
        </p>
        {cards.length > 0 ? (
          <p>
            You'll start with one deck holding one copy of each of your {cards.length} cards, a discard pile and a
            play area. You can change all of it.
          </p>
        ) : (
          <p className="hint">You have no cards yet. Make some in the Cards tab first, or pick a sample project from New….</p>
        )}
        <button type="button" className="primary" disabled={cards.length === 0} onClick={() => onChange((p) => ({ ...p, table: starterTable(p.cards, card) }))}>
          Set up the table
        </button>
      </section>
    )
  }

  const addZone = () => {
    const at = { x: (size.width / 2 - view.x) / view.scale, y: (size.height / 2 - view.y) / view.scale }
    const zone: TableZone = {
      id: newTableId('zone'), name: `Zone ${table.zones.length + 1}`, x: at.x - card.width * 1.5,
      y: at.y - card.height / 2, width: card.width * 3, height: card.height + 10,
      color: ZONE_COLORS[table.zones.length % ZONE_COLORS.length],
    }
    changeTable((t) => ({ ...t, zones: [...t.zones, zone] }))
    setSelection({ kind: 'zone', id: zone.id })
  }
  const addDeck = (pile: boolean) => {
    const at = { x: (size.width / 2 - view.x) / view.scale, y: (size.height / 2 - view.y) / view.scale }
    const deck = makeDeck(pile ? 'Pile' : `Deck ${table.decks.length + 1}`, at.x, at.y,
      pile ? [] : cards.map((c) => ({ cardId: c.id, count: 1 })))
    deck.faceUp = pile
    changeTable((t) => ({ ...t, decks: [...t.decks, rebuildPile(deck)] }))
    setSelection({ kind: 'deck', id: deck.id })
  }

  // ----- What's on screen -----

  const dragging = gesture?.moved && gesture.kind === 'card' ? gesture : null
  // Zones and decks being dragged are drawn where they'd land.
  const shownTable: TableState = (() => {
    if (!gesture?.moved) return table
    const dx = (pointer.x - gesture.start.x) / view.scale
    const dy = (pointer.y - gesture.start.y) / view.scale
    if (gesture.kind === 'zone') return changeZone(table, gesture.zone.id, zoneAfter(gesture.zone, gesture.resize, dx, dy))
    if (gesture.kind === 'deck') return changeDeck(table, gesture.id, { x: gesture.from.x + dx, y: gesture.from.y + dy })
    if (dragging?.source.kind === 'pileTop') {
      const deckId = dragging.source.deckId
      return changeDeck(table, deckId, { pile: table.decks.find((d) => d.id === deckId)!.pile.slice(0, -1) })
    }
    return table
  })()

  const cardIndex = new Map(cards.map((c, i) => [c.id, i]))
  const titleOf = (cardId: string) => {
    const c = cards.find((x) => x.id === cardId)
    return c ? cardTitle(template, c, cardIndex.get(cardId)!) : ''
  }
  // Small labels under cards on the table while a game runs: who owns the
  // card and its stats, like "P1 · 3/2".
  const badges = new Map<string, { text: string; changed: boolean }>()
  if (ctx && table.play) {
    for (const piece of table.pieces) {
      if (piece.faceDown) continue
      // Only stats printed on the card (a spell or relic with empty boxes shows none).
      const printed = ctx.game.stats.filter((s) => hasNumber(ctx, piece.cardId, s.fieldId))
      const stats = printed.length > 0 ? ctx.game.stats.map((s) => statValue(ctx, piece, s.id)) : []
      const owner = ctx.game.players.length > 1 && piece.owner !== undefined ? `P${piece.owner + 1}` : ''
      const text = [owner, stats.join('/')].filter(Boolean).join(' · ')
      const changed = Object.values({ ...piece.mods, ...piece.temp }).some((n) => n !== 0)
      if (text) badges.set(piece.id, { text, changed })
    }
  }
  const previewId = hovered ?? (selectedPiece ?? selectedHand)?.cardId ?? null
  const preview = previewId ? pictures.get(previewId) : undefined
  const backLabel = template.name || 'TCG'
  // While a bot has the turn, its hand is in the tray: show only card backs.
  const botHand = !!(ctx && table?.play && !isOver(table) && botFor(ctx, table.play.active))

  return (
    <>
      <aside className="panel panel-left table-setup">
        <h2>Decks and piles</h2>
        <ul className="table-list">
          {table.decks.map((deck) => (
            <li key={deck.id}>
              <button type="button" className="table-list-name" aria-pressed={deck.id === selectedDeck?.id}
                onClick={() => setSelection({ kind: 'deck', id: deck.id })}>
                {deck.name} <span className="table-count">{deck.pile.length}</span>
                {listChanged(table, deck) && <span className="note-dot" title="The list was changed: reset to use it" />}
              </button>
              <button type="button" onClick={() => drawFrom(deck.id)} disabled={deck.pile.length === 0}
                title="Draw the top card into your hand">Draw</button>
            </li>
          ))}
        </ul>
        <div className="tool-group">
          <button type="button" onClick={() => addDeck(false)}>+ Deck</button>
          <button type="button" onClick={() => addDeck(true)} title="An empty face-up pile, like a discard pile">+ Pile</button>
        </div>

        <h3>Zones</h3>
        <ul className="table-list">
          {table.zones.map((zone) => (
            <li key={zone.id}>
              <button type="button" className="table-list-name" aria-pressed={zone.id === selectedZone?.id}
                onClick={() => setSelection({ kind: 'zone', id: zone.id })}>
                <span className="zone-swatch" style={{ background: zone.color }} /> {zone.name}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={addZone}>+ Zone</button>

        <h3>Table</h3>
        <p className="hint">
          {table.pieces.length} on the table, {table.hand.length} in hand.
        </p>
        <button type="button" onClick={() => {
          changeTable((t) => ({ ...resetAll(t), play: undefined }))
          setSelection(null)
        }} title="Every card goes back to its deck, and each deck is shuffled">
          Reset table
        </button>
        <p className="hint">
          Click a deck to draw, drag cards anywhere, double-click a card to flip it. Undo works here too.
        </p>
      </aside>

      <section className="table-area">
        {ctx ? <GameBar ctx={ctx} table={table} changeTable={changeTable} /> : (
          <p className="game-bar hint">Describe how your game is played on the Game tab, and the table can run the turns for you.</p>
        )}
        <div className="table-felt" ref={boxRef}>
          {size.width > 0 && (
            <TableCanvas width={size.width} height={size.height} view={view} table={shownTable} card={card}
              pictures={pictures} backLabel={backLabel} badges={badges}
              hiddenPieceId={dragging?.source.kind === 'piece' ? dragging.source.id : undefined}
              selectedId={selection?.id}
              targetDeckId={target?.kind === 'pile' ? target.deckId : undefined}
              onPress={onPress} onHover={setHovered}
              onWheel={(e) => {
                e.preventDefault()
                const rect = boxRef.current!.getBoundingClientRect()
                zoomAt(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - rect.left, e.clientY - rect.top)
              }} />
          )}
          <div className="table-zoom tool-group">
            <button type="button" onClick={() => zoomAt(1 / 1.25)} aria-label="Zoom out">−</button>
            <button type="button" onClick={() => zoomAt(1.25)} aria-label="Zoom in">+</button>
            <button type="button" onClick={fit} title="Show everything on the table">Fit</button>
          </div>
        </div>

        <div className={target?.kind === 'hand' ? 'table-hand drop' : 'table-hand'} ref={handRef}
          aria-label="Your hand">
          {ctx && table.play && ctx.game.players.length > 1 && (
            <span className="hand-owner">{playerName(ctx, table.play.active)}</span>
          )}
          {table.hand.length === 0 && <span className="hint">Your hand is empty. Click a deck to draw.</span>}
          {botHand && <span className="hint">A bot's hand stays hidden.</span>}
          {botHand && table.hand.map((copy) => (
            <div key={copy.id} className="hand-card face-down" style={{ aspectRatio: `${card.width} / ${card.height}` }}
              aria-label="A hidden card" />
          ))}
          {!botHand && table.hand.map((copy, i) => {
            const picture = pictures.get(copy.cardId)
            const beingDragged = dragging?.source.kind === 'hand' && dragging.source.id === copy.id
            return (
              <div key={copy.id} data-copy={copy.id} role="button" tabIndex={0}
                className={['hand-card', selectedHand?.id === copy.id && 'selected', beingDragged && 'lifted',
                  target?.kind === 'hand' && target.index === i && 'insert-before'].filter(Boolean).join(' ')}
                title={`${titleOf(copy.cardId)} (double-click to play)`}
                style={{ aspectRatio: `${card.width} / ${card.height}` }}
                onPointerDown={(e) => onHandPress(copy.id, e)}
                onPointerEnter={() => setHovered(copy.cardId)} onPointerLeave={() => setHovered(null)}
                onKeyDown={(e) => e.key === 'Enter' && playToTable(copy.id)}>
                {picture && <img src={picture.url} alt={titleOf(copy.cardId)} draggable={false} />}
              </div>
            )
          })}
        </div>
      </section>

      <aside className="panel panel-right table-inspector">
        {preview ? (
          <img className="table-preview" src={preview.url} alt={titleOf(previewId!)}
            style={{ aspectRatio: `${card.width} / ${card.height}` }} />
        ) : (
          <p className="hint">Point at a card to see it up close.</p>
        )}

        {(selectedPiece || selectedHand) && (
          <>
            <h2>{titleOf((selectedPiece ?? selectedHand)!.cardId)}</h2>
            <div className="table-actions">
              {selectedPiece && (
                <>
                  <button type="button" onClick={flip} title={withKeys('Turn face up or face down', 'F')}>
                    {selectedPiece.faceDown ? 'Turn face up' : 'Turn face down'}
                  </button>
                  <button type="button" onClick={tap} title={withKeys('Turn sideways, e.g. to show it was used', 'T')}>
                    {selectedPiece.tapped ? 'Untap' : 'Tap'}
                  </button>
                  <button type="button" onClick={toHand} title={withKeys('Back to your hand', 'H')}>To hand</button>
                </>
              )}
              {selectedHand && <button type="button" onClick={() => playToTable(selectedHand.id)}>Play to table</button>}
              {table.decks.map((deck) => (
                <button key={deck.id} type="button" onClick={() => toDeck(deck.id)}>On top of {deck.name}</button>
              ))}
              <button type="button" className="link-button" onClick={() => onEditCard((selectedPiece ?? selectedHand)!.cardId)}>
                Edit this card
              </button>
            </div>
            {ctx && <CardGameInfo ctx={ctx} table={table} cardId={(selectedPiece ?? selectedHand)!.cardId}
              piece={selectedPiece} changeTable={changeTable} />}
          </>
        )}

        {selectedDeck && (
          <DeckSettings key={selectedDeck.id} table={table} deckId={selectedDeck.id} titleOf={titleOf}
            cards={cards.map((c) => c.id)} changeTable={changeTable}
            onShuffle={() => shuffle(selectedDeck.id)} onDraw={() => drawFrom(selectedDeck.id)}
            onRemove={() => {
              changeTable((t) => removeDeck(t, selectedDeck.id))
              setSelection(null)
            }} />
        )}

        {selectedZone && (
          <>
            <h2>Zone</h2>
            <label className="field">
              <span>Name</span>
              <input value={selectedZone.name}
                onChange={(e) => changeTable((t) => changeZone(t, selectedZone.id, { name: e.target.value }), `zone:${selectedZone.id}:name`)} />
            </label>
            <div className="zone-colors" role="radiogroup" aria-label="Colour">
              {ZONE_COLORS.map((color) => (
                <button key={color} type="button" role="radio" aria-checked={selectedZone.color === color}
                  style={{ background: color }} aria-label={color}
                  onClick={() => changeTable((t) => changeZone(t, selectedZone.id, { color }))} />
              ))}
              <input type="color" value={selectedZone.color} aria-label="Any colour"
                onChange={(e) => changeTable((t) => changeZone(t, selectedZone.id, { color: e.target.value }), `zone:${selectedZone.id}:color`)} />
            </div>
            <p className="hint">Drag the name tab to move the zone, and the corner to resize it.</p>
            <button type="button" className="danger" onClick={() => {
              changeTable((t) => ({ ...t, zones: t.zones.filter((z) => z.id !== selectedZone.id) }))
              setSelection(null)
            }}>Delete zone</button>
          </>
        )}
      </aside>

      {dragging && (
        // The card you're dragging floats above everything, so it can go from
        // the table to your hand and back.
        <div className={dragging.faceDown ? 'table-ghost face-down' : 'table-ghost'}
          style={{
            left: pointer.x - (dragging.grab.x + card.width / 2) * view.scale,
            top: pointer.y - (dragging.grab.y + card.height / 2) * view.scale,
            width: card.width * view.scale,
            height: card.height * view.scale,
            transform: dragging.tapped ? 'rotate(90deg)' : undefined,
            transformOrigin: `${(dragging.grab.x + card.width / 2) * view.scale}px ${(dragging.grab.y + card.height / 2) * view.scale}px`,
          }}>
          {!dragging.faceDown && pictures.get(dragging.cardId) && (
            <img src={pictures.get(dragging.cardId)!.url} alt="" draggable={false} />
          )}
          {dragging.faceDown && <span style={{ fontSize: 5 * view.scale }}>{backLabel}</span>}
        </div>
      )}
    </>
  )
}

type DeckSettingsProps = {
  table: TableState
  deckId: string
  cards: string[]
  titleOf: (cardId: string) => string
  changeTable: (update: (t: TableState) => TableState, mergeKey?: string) => void
  onShuffle: () => void
  onDraw: () => void
  onRemove: () => void
}

// The selected deck: its name, which cards are in it and how many of each.
function DeckSettings({ table, deckId, cards, titleOf, changeTable, onShuffle, onDraw, onRemove }: DeckSettingsProps) {
  const deck = table.decks.find((d) => d.id === deckId)!
  const counts = new Map(deck.list.map((e) => [e.cardId, e.count]))
  const total = deck.list.reduce((sum, e) => sum + e.count, 0)
  const changed = listChanged(table, deck)
  const setCount = (cardId: string, count: number) =>
    changeTable((t) => {
      const d = t.decks.find((x) => x.id === deckId)!
      const others = d.list.filter((e) => e.cardId !== cardId)
      // Kept in the same order as your cards, so the list doesn't jump around.
      const list = count > 0 ? [...others, { cardId, count }].sort((a, b) => cards.indexOf(a.cardId) - cards.indexOf(b.cardId)) : others
      return changeDeck(t, deckId, { list })
    }, `deck:${deckId}:${cardId}`)
  const setAll = (count: number) =>
    changeTable((t) => changeDeck(t, deckId, { list: count ? cards.map((cardId) => ({ cardId, count })) : [] }))

  return (
    <>
      <h2>Deck</h2>
      <label className="field">
        <span>Name</span>
        <input value={deck.name}
          onChange={(e) => changeTable((t) => changeDeck(t, deckId, { name: e.target.value }), `deck:${deckId}:name`)} />
      </label>
      <label className="toggle">
        <input type="checkbox" checked={deck.faceUp}
          onChange={(e) => changeTable((t) => changeDeck(t, deckId, { faceUp: e.target.checked }))} />
        Face up (like a discard pile)
      </label>
      <div className="table-actions">
        <button type="button" onClick={onDraw} disabled={deck.pile.length === 0} title={withKeys('Draw a card', 'D')}>Draw</button>
        <button type="button" onClick={onShuffle} disabled={deck.pile.length < 2} title={withKeys('Shuffle', 'S')}>Shuffle</button>
        <button type="button" className={changed ? 'primary' : undefined} onClick={() => changeTable((t) => resetDeck(t, deckId))}
          title="Gathers this deck's cards from everywhere and makes a fresh, shuffled pile from the list">
          Reset deck
        </button>
      </div>
      {changed && <p className="hint">You changed the list. Reset the deck to use it.</p>}

      <h3>Cards in this deck ({total})</h3>
      <div className="tool-group">
        <button type="button" className="link-button" onClick={() => setAll(1)}>One of each</button>
        <button type="button" className="link-button" onClick={() => setAll(0)}>None</button>
      </div>
      {cards.length === 0 && <p className="hint">Make some cards in the Cards tab first.</p>}
      <ul className="deck-list">
        {cards.map((cardId) => (
          <li key={cardId}>
            <span>{titleOf(cardId)}</span>
            <input type="number" min={0} max={99} value={counts.get(cardId) ?? 0} aria-label={`Copies of ${titleOf(cardId)}`}
              onChange={(e) => setCount(cardId, clamp(Math.round(Number(e.target.value) || 0), 0, 99))} />
          </li>
        ))}
      </ul>
      <button type="button" className="danger" onClick={onRemove}>Delete deck</button>
    </>
  )
}

// A zone after dragging its name tab (move) or its corner (resize) by dx, dy mm.
function zoneAfter(zone: TableZone, resize: boolean, dx: number, dy: number): Partial<TableZone> {
  return resize
    ? { width: Math.max(20, zone.width + dx), height: Math.max(20, zone.height + dy) }
    : { x: zone.x + dx, y: zone.y + dy }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

// A card's cost, stats and abilities, under its picture in the right panel.
function CardGameInfo({ ctx, table, cardId, piece, changeTable }: {
  ctx: GameContext
  table: TableState
  cardId: string
  piece?: TablePiece
  changeTable: (update: (t: TableState) => TableState, mergeKey?: string) => void
}) {
  const { game } = ctx
  const abilities = abilitiesOf(ctx, cardId)
  const cost = costOf(ctx, cardId)
  const running = !!table.play
  return (
    <div className="card-game-info">
      {(cost > 0 && game.costResource) || (piece && game.stats.length > 0) ? (
        <p className="card-game-stats">
          {cost > 0 && game.costResource && <span>Costs {cost} {resourceName(ctx, game.costResource)}</span>}
          {piece && game.stats.map((s) => {
            const value = statValue(ctx, piece, s.id)
            const change = (piece.mods?.[s.id] ?? 0) + (piece.temp?.[s.id] ?? 0)
            return (
              <span key={s.id}>
                {s.name} <b>{value}</b>{change !== 0 && <small> ({change > 0 ? '+' : ''}{change})</small>}
              </span>
            )
          })}
        </p>
      ) : null}
      {abilities.length > 0 && (
        <ul className="card-abilities">
          {abilities.map(({ ability, from }) => (
            <li key={`${from ?? ''}:${ability.id}`}>
              {from && <strong>{from}: </strong>}{describeAbility(ability, game)}
              {ability.trigger === 'activate' && piece && (
                <button type="button" disabled={!running} title={running ? undefined : 'Start a game first'}
                  onClick={() => changeTable((t) => activate(ctx, t, piece.id, ability))}>Use</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {piece && running && game.combat && isFighter(ctx, piece) && (
        <div className="card-attack">
          <div className="table-actions">
            <button type="button" onClick={() => changeTable((t) => attackPlayer(ctx, t, piece.id))}
              title="It taps and the opponent loses its attack in Life">
              ⚔ Attack {playerName(ctx, ((piece.owner ?? table.play!.active) + 1) % Math.max(1, game.players.length))}
            </button>
            <button type="button" onClick={() => changeTable((t) => attackCard(ctx, t, piece.id))}
              title="It taps; then click one of the opponent's cards. Both deal their attack to each other">
              ⚔ Attack a card…
            </button>
          </div>
          {cantAttack(ctx, table, piece) && <p className="hint">Not allowed now: {cantAttack(ctx, table, piece)}.</p>}
        </div>
      )}
      {piece && (piece.mods || piece.temp) && (
        <button type="button" className="link-button"
          onClick={() => changeTable((t) => ({ ...t, pieces: t.pieces.map((p) => (p.id === piece.id ? { ...p, mods: undefined, temp: undefined } : p)) }))}>
          Clear stat changes
        </button>
      )}
    </div>
  )
}
