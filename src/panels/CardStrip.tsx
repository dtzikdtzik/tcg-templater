import { CardCanvas } from '../editor/CardCanvas'
import type { Template } from '../editor/types'
import { applyCard, cardTitle } from '../project/cards'
import type { Card } from '../project/types'

// How many little cards fit in the strip at once. Arrows page through the rest.
const VISIBLE = 7
// Thumbnail size: 1.1 px per mm makes a standard card about 69 × 97 px.
const THUMB_PX_PER_MM = 1.1

type Props = {
  template: Template
  cards: Card[]
  // The card shown on the big canvas, or null for the bare template.
  previewId: string | null
  onPreview: (id: string | null) => void
  // Opens the card in the Cards tab, to change its text and pictures.
  onEditCard: (id: string) => void
}

// The strip along the bottom of the Design tab. It shows your cards drawn
// with the template you're editing, so you see every change on real cards
// right away. Click one to put it on the big canvas.
export function CardStrip({ template, cards, previewId, onPreview, onEditCard }: Props) {
  if (cards.length === 0) return null

  const index = cards.findIndex((c) => c.id === previewId)
  // Which cards are in view: a window of VISIBLE cards that keeps the
  // previewed one in sight.
  const first = Math.max(0, Math.min(index - Math.floor(VISIBLE / 2), cards.length - VISIBLE))
  const shown = cards.slice(first, first + VISIBLE)
  const step = (by: number) => {
    const next = cards[Math.max(0, Math.min(cards.length - 1, (index < 0 ? 0 : index + by)))]
    onPreview(next.id)
  }
  const current = index >= 0 ? cards[index] : null

  return (
    <nav className="card-strip" aria-label="Your cards">
      <div className="card-strip-label">
        {current ? (
          <>
            <span>Previewing</span>
            <strong>{index + 1} / {cards.length}</strong>
            <button type="button" className="link-button" onClick={() => onEditCard(current.id)}>Edit card</button>
          </>
        ) : (
          <>
            <span>Template</span>
            <strong>{cards.length} cards</strong>
          </>
        )}
      </div>
      <button type="button" className={previewId === null ? 'strip-template active' : 'strip-template'}
        aria-pressed={previewId === null} onClick={() => onPreview(null)}
        title="Show the bare template, with its placeholder text">
        Template
      </button>
      <button type="button" className="strip-arrow" onClick={() => step(-1)} disabled={index <= 0}
        aria-label="Previous card">‹</button>
      <div className="strip-cards">
        {shown.map((card, i) => (
          <button key={card.id} type="button" className="strip-card" aria-pressed={card.id === previewId}
            title={cardTitle(template, card, first + i)} onClick={() => onPreview(card.id)}
            onDoubleClick={() => onEditCard(card.id)}>
            <CardCanvas template={applyCard(template, card)} pixelsPerMm={THUMB_PX_PER_MM} readOnly paddingMm={0} />
          </button>
        ))}
      </div>
      <button type="button" className="strip-arrow" onClick={() => step(1)} disabled={index >= cards.length - 1}
        aria-label="Next card">›</button>
    </nav>
  )
}
