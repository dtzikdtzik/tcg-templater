import type Konva from 'konva'
import { Group, Image, Layer, Rect, Stage, Text } from 'react-konva'
import { CARD_CORNER_RADIUS_MM } from '../editor/card'
import type { TableDeck, TablePiece, TableState, TableZone } from './model'
import type { CardPicture } from './useCardImages'

// The tabletop itself, drawn with Konva like the card designer. This file
// only *draws*: every press on something is handed back to TableView through
// `onPress`, which decides whether it becomes a drag, a click or a pan.

export type View = { x: number; y: number; scale: number }

// What was pressed. `at` is the pointer's place on the table, in mm.
export type Press =
  | { kind: 'background' }
  | { kind: 'zone'; id: string; handle: 'body' | 'label' | 'resize' }
  | { kind: 'deck'; id: string; handle: 'pile' | 'label' }
  | { kind: 'piece'; id: string }

type Props = {
  width: number
  height: number
  view: View
  table: TableState
  card: { width: number; height: number }
  pictures: Map<string, CardPicture>
  // Things being dragged right now are hidden (the floating copy shows them).
  hiddenPieceId?: string
  selectedId?: string
  // The pile a dragged card would land on, to light it up.
  targetDeckId?: string
  backLabel: string
  // Labels under cards while a game runs (owner and stats), by piece id.
  badges?: Map<string, { text: string; changed: boolean }>
  onPress: (press: Press, e: PointerEvent) => void
  onWheel: (e: WheelEvent) => void
  onHover: (cardId: string | null) => void
}

export function TableCanvas(props: Props) {
  const { width, height, view, table, selectedId, onPress, onHover } = props
  const press = (p: Press) => (e: Konva.KonvaEventObject<PointerEvent>) => {
    // Stops the same press from also reaching the background behind it.
    e.cancelBubble = true
    onPress(p, e.evt)
  }

  return (
    <Stage width={width} height={height} x={view.x} y={view.y} scaleX={view.scale} scaleY={view.scale}
      onPointerDown={(e) => onPress({ kind: 'background' }, e.evt)}
      onWheel={(e) => props.onWheel(e.evt)}>
      <Layer>
        {table.zones.map((zone) => (
          <ZoneNode key={zone.id} zone={zone} selected={zone.id === selectedId} scale={view.scale}
            onBody={press({ kind: 'zone', id: zone.id, handle: 'body' })}
            onLabel={press({ kind: 'zone', id: zone.id, handle: 'label' })}
            onResize={press({ kind: 'zone', id: zone.id, handle: 'resize' })} />
        ))}
        {table.decks.map((deck) => (
          <DeckNode key={deck.id} {...props} deck={deck} selected={deck.id === selectedId}
            targeted={deck.id === props.targetDeckId}
            onPile={press({ kind: 'deck', id: deck.id, handle: 'pile' })}
            onLabel={press({ kind: 'deck', id: deck.id, handle: 'label' })} />
        ))}
        {table.pieces.map((piece) => piece.id !== props.hiddenPieceId && (
          <Group key={piece.id} x={piece.x} y={piece.y} rotation={piece.tapped ? 90 : 0}
            onPointerDown={press({ kind: 'piece', id: piece.id })}
            onPointerEnter={() => onHover(piece.cardId)} onPointerLeave={() => onHover(null)}>
            <CardFace {...props} piece={piece} />
            {props.badges?.get(piece.id) && <Badge card={props.card} {...props.badges.get(piece.id)!} />}
            {piece.id === selectedId && <Outline card={props.card} scale={view.scale} />}
          </Group>
        ))}
      </Layer>
    </Stage>
  )
}

// One card, centred on (0, 0): its picture, or its back when face down.
function CardFace({ card, pictures, backLabel, piece }: Props & { piece: { cardId: string; faceDown: boolean } }) {
  const picture = pictures.get(piece.cardId)
  if (piece.faceDown || !picture) {
    return <CardBack card={card} label={piece.faceDown ? backLabel : 'Drawing…'} />
  }
  return (
    <Image image={picture.canvas} x={-card.width / 2} y={-card.height / 2} width={card.width} height={card.height}
      cornerRadius={CARD_CORNER_RADIUS_MM} shadowColor="black" shadowOpacity={0.35} shadowBlur={3} shadowOffsetY={0.8} />
  )
}

// Every card shares the same simple back for now: a dark card with a gold
// border and the game's name.
export function CardBack({ card, label }: { card: { width: number; height: number }; label: string }) {
  const inset = 3.5
  return (
    <Group x={-card.width / 2} y={-card.height / 2}>
      <Rect width={card.width} height={card.height} cornerRadius={CARD_CORNER_RADIUS_MM} fill="#2a2540"
        shadowColor="black" shadowOpacity={0.35} shadowBlur={3} shadowOffsetY={0.8} />
      <Rect x={inset} y={inset} width={card.width - inset * 2} height={card.height - inset * 2}
        cornerRadius={1.5} stroke="#c9a85a" strokeWidth={0.6} />
      <Text text={label} width={card.width} y={card.height / 2 - 3} align="center" fontSize={5}
        fontFamily="Fraunces Variable, Georgia, serif" fill="#e7d6a6" />
    </Group>
  )
}

// A small dark tag on the bottom edge of a card, gold when a stat was changed.
function Badge({ card, text, changed }: { card: { width: number; height: number }; text: string; changed: boolean }) {
  const width = Math.min(card.width - 4, text.length * 2.6 + 6)
  return (
    <Group y={card.height / 2 - 4} listening={false}>
      <Rect x={-width / 2} width={width} height={7} cornerRadius={3.5} fill={changed ? '#f4c542' : 'rgba(0,0,0,0.75)'} />
      <Text text={text} x={-width / 2} y={1.3} width={width} align="center" fontSize={4.4} fontStyle="600"
        fill={changed ? '#1c1b19' : 'white'} wrap="none" />
    </Group>
  )
}

function Outline({ card, scale }: { card: { width: number; height: number }; scale: number }) {
  const pad = 1
  return (
    <Rect x={-card.width / 2 - pad} y={-card.height / 2 - pad} width={card.width + pad * 2} height={card.height + pad * 2}
      cornerRadius={CARD_CORNER_RADIUS_MM + pad} stroke="#f4c542" strokeWidth={2.5 / scale} listening={false} />
  )
}

type ZoneProps = {
  zone: TableZone
  selected: boolean
  scale: number
  onBody: (e: Konva.KonvaEventObject<PointerEvent>) => void
  onLabel: (e: Konva.KonvaEventObject<PointerEvent>) => void
  onResize: (e: Konva.KonvaEventObject<PointerEvent>) => void
}

// A zone: a see-through coloured area with its name in a tab at the top-left.
// Drag the name to move it, the corner to resize it.
function ZoneNode({ zone, selected, scale, onBody, onLabel, onResize }: ZoneProps) {
  const handle = 10 / scale
  return (
    <Group x={zone.x} y={zone.y}>
      <Rect width={zone.width} height={zone.height} fill={zone.color} opacity={0.28} cornerRadius={4}
        onPointerDown={onBody} />
      <Rect width={zone.width} height={zone.height} cornerRadius={4} listening={false}
        stroke={selected ? '#f4c542' : zone.color} strokeWidth={(selected ? 2.5 : 1.5) / scale} dash={[6 / scale, 4 / scale]} />
      <Group onPointerDown={onLabel}>
        <Rect y={-8} width={Math.min(zone.width, zone.name.length * 2.6 + 8)} height={8} fill={zone.color}
          cornerRadius={[3, 3, 0, 0]} />
        <Text text={zone.name} x={3} y={-6.5} fontSize={4.6} fill="white" fontStyle="600"
          width={Math.max(10, zone.width - 6)} wrap="none" ellipsis />
      </Group>
      <Rect x={zone.width - handle} y={zone.height - handle} width={handle} height={handle}
        fill={selected ? '#f4c542' : zone.color} opacity={selected ? 1 : 0.6} cornerRadius={[0, 0, 4, 0]}
        onPointerDown={onResize} />
    </Group>
  )
}

type DeckProps = Props & {
  deck: TableDeck
  selected: boolean
  targeted: boolean
  onPile: (e: Konva.KonvaEventObject<PointerEvent>) => void
  onLabel: (e: Konva.KonvaEventObject<PointerEvent>) => void
}

// A deck's pile. A few offset card edges underneath show roughly how many
// cards are left, and the name tag above says exactly.
function DeckNode(props: DeckProps) {
  const { deck, card, selected, targeted, view, onPile, onLabel, onHover } = props
  const top = deck.pile[deck.pile.length - 1]
  const layers = Math.min(4, Math.ceil(deck.pile.length / 8))
  const shown: Pick<TablePiece, 'cardId' | 'faceDown'> | null = top ? { cardId: top.cardId, faceDown: !deck.faceUp } : null
  return (
    <Group x={deck.x} y={deck.y}>
      <Group onPointerDown={onPile}
        onPointerEnter={() => deck.faceUp && top && onHover(top.cardId)} onPointerLeave={() => onHover(null)}>
        {/* An empty pile is a dashed outline you can drop cards onto. */}
        <Rect x={-card.width / 2} y={-card.height / 2} width={card.width} height={card.height}
          cornerRadius={CARD_CORNER_RADIUS_MM} fill="rgba(255,255,255,0.06)"
          stroke={targeted ? '#f4c542' : 'rgba(255,255,255,0.45)'} strokeWidth={(targeted ? 3 : 1.5) / view.scale}
          dash={[5 / view.scale, 4 / view.scale]} />
        {Array.from({ length: layers }, (_, i) => (
          <Group key={i} x={(layers - i) * 0.7} y={(layers - i) * 0.7}>
            <CardBack card={card} label="" />
          </Group>
        ))}
        {shown && <CardFace {...props} piece={shown} />}
        {(selected || targeted) && <Outline card={card} scale={view.scale} />}
      </Group>
      <Group y={-card.height / 2 - 9} onPointerDown={onLabel}>
        <Rect x={-card.width / 2} width={card.width} height={7} cornerRadius={3.5}
          fill={selected ? '#f4c542' : 'rgba(0,0,0,0.45)'} />
        <Text text={`${deck.name} · ${deck.pile.length}`} x={-card.width / 2} y={1.3} width={card.width} align="center"
          fontSize={4.4} fill={selected ? '#1c1b19' : 'white'} fontStyle="600" wrap="none" ellipsis />
      </Group>
    </Group>
  )
}
