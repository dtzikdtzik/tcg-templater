import { useEffect, useState } from 'react'
import { cardSize } from '../editor/card'
import type { Template } from '../editor/types'
import type { Asset } from '../library/types'
import { applyCard } from '../project/cards'
import type { Card } from '../project/types'
import { renderDrawing } from '../render/draw'

// How sharp the pictures of cards on the table are. 8 pixels per mm makes a
// standard card 504 × 704 pixels: crisp when you zoom in, and still quick.
const TABLE_PX_PER_MM = 8

// A picture of each card, ready to draw on the table. Drawing every element
// of 60 cards over and over while you drag would be slow, so each card is
// drawn once into a picture (with the exporter's renderDrawing), and the table just
// shows that picture. `canvas` goes to Konva, `url` to plain <img> tags.
export type CardPicture = { canvas: HTMLCanvasElement; url: string }

// Remembers pictures between visits to the tab. The key is the card's whole
// filled-in template as text, so any change to the card or the template
// gives a new key, and only cards that really changed are drawn again.
const cache = new Map<string, CardPicture>()

export function useCardImages(template: Template, cards: Card[], assets: Map<string, Asset>) {
  const [pictures, setPictures] = useState<Map<string, CardPicture>>(() => new Map())

  useEffect(() => {
    let cancelled = false
    async function drawAll() {
      const next = new Map<string, CardPicture>()
      for (const card of cards) {
        const filled = applyCard(template, card)
        // Uploaded pictures load in later, so how many are known is part of the key.
        const key = `${assets.size}:${JSON.stringify(filled)}`
        let picture = cache.get(key)
        if (!picture) {
          const canvas = await renderDrawing({ ...filled, ...cardSize(filled) }, assets, TABLE_PX_PER_MM)
          if (cancelled) return
          picture = { canvas, url: canvas.toDataURL() }
          cache.set(key, picture)
        }
        next.set(card.id, picture)
      }
      if (!cancelled) setPictures(next)
    }
    drawAll()
    return () => {
      cancelled = true
    }
  }, [template, cards, assets])

  return pictures
}
