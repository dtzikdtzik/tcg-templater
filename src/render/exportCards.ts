import { jsPDF } from 'jspdf'
import JSZip from 'jszip'
import Konva from 'konva'
import { CARD_HEIGHT_MM, CARD_WIDTH_MM } from '../editor/card'
import type { Template } from '../editor/types'
import type { Asset } from '../library/types'
import { applyCard, cardTitle } from '../project/cards'
import { downloadBlob } from '../project/storage'
import type { Card } from '../project/types'
import { shapesFor, type ShapeSpec } from './shapes'

// Print quality: 300 dots per inch, which is about 11.8 pixels per mm.
// A 63 × 88 mm card becomes a 744 × 1039 pixel image.
export const PRINT_DPI = 300
const PX_PER_MM = PRINT_DPI / 25.4

// Draws one card onto a fresh <canvas>, using plain Konva (no React), so it
// works off-screen. It uses the same shapesFor() as the editor, so exports
// look exactly like the preview.
export async function renderCard(template: Template, assets: Map<string, Asset>): Promise<HTMLCanvasElement> {
  const images = await loadImages(template, assets)

  const stage = new Konva.Stage({
    container: document.createElement('div'),
    width: Math.round(CARD_WIDTH_MM * PX_PER_MM),
    height: Math.round(CARD_HEIGHT_MM * PX_PER_MM),
    scaleX: PX_PER_MM,
    scaleY: PX_PER_MM,
  })
  const layer = new Konva.Layer()
  stage.add(layer)

  // Exports are full rectangles: printers cut the corners afterwards.
  layer.add(new Konva.Rect({ width: CARD_WIDTH_MM, height: CARD_HEIGHT_MM, fill: template.background }))
  for (const el of template.elements) {
    if (el.hidden) continue
    const group = new Konva.Group({ x: el.x, y: el.y, rotation: el.rotation })
    const image = el.type === 'image' ? images.get(el.assetId) : undefined
    for (const spec of shapesFor(el, image, false)) group.add(createNode(spec))
    layer.add(group)
  }

  const canvas = layer.toCanvas({ pixelRatio: 1 })
  stage.destroy()
  return canvas
}

function createNode(spec: ShapeSpec): Konva.Shape {
  switch (spec.kind) {
    case 'rect':
      return new Konva.Rect(spec.attrs)
    case 'ellipse':
      return new Konva.Ellipse(spec.attrs)
    case 'text':
      return new Konva.Text(spec.attrs)
    case 'image':
      return new Konva.Image(spec.attrs)
  }
}

// Loads every picture the template uses, and waits until they're all ready.
async function loadImages(template: Template, assets: Map<string, Asset>) {
  const ids = new Set(template.elements.map((el) => (el.type === 'image' ? el.assetId : '')).filter(Boolean))
  const loaded = new Map<string, HTMLImageElement>()
  await Promise.all(
    [...ids].map(async (id) => {
      const asset = assets.get(id)
      if (!asset) return
      const img = new window.Image()
      img.src = asset.src
      try {
        await img.decode()
        loaded.set(id, img)
      } catch {
        // A broken picture is left out rather than stopping the whole export.
      }
    }),
  )
  return loaded
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image.'))), 'image/png'),
  )
}

// A file-name-safe version of a card's title: "Fire Drake!" -> "fire-drake".
function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card'
}

function fileNameFor(template: Template, card: Card, index: number) {
  return `${String(index + 1).padStart(3, '0')}-${slug(cardTitle(template, card, index))}.png`
}

export async function downloadCardPng(template: Template, card: Card, index: number, assets: Map<string, Asset>) {
  const canvas = await renderCard(applyCard(template, card), assets)
  downloadBlob(await canvasToBlob(canvas), fileNameFor(template, card, index))
}

// Every card as its own PNG, bundled into one .zip file.
export async function downloadAllPngs(template: Template, cards: Card[], assets: Map<string, Asset>,
  onProgress: (done: number) => void) {
  const zip = new JSZip()
  for (const [index, card] of cards.entries()) {
    const canvas = await renderCard(applyCard(template, card), assets)
    zip.file(fileNameFor(template, card, index), await canvasToBlob(canvas))
    onProgress(index + 1)
  }
  downloadBlob(await zip.generateAsync({ type: 'blob' }), `${slug(template.name)}-cards.zip`)
}

export type PaperSize = 'A4' | 'Letter'

const PAPER_MM: Record<PaperSize, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  Letter: { width: 215.9, height: 279.4 },
}

// A printable PDF: 3 × 3 cards per page at true size, with crop marks in the
// margins showing where to cut.
export async function downloadPrintPdf(template: Template, cards: Card[], assets: Map<string, Asset>,
  paper: PaperSize, onProgress: (done: number) => void) {
  const { width: pageW, height: pageH } = PAPER_MM[paper]
  const cols = 3
  const rows = 3
  const gridW = cols * CARD_WIDTH_MM
  const gridH = rows * CARD_HEIGHT_MM
  const left = (pageW - gridW) / 2
  const top = (pageH - gridH) / 2

  const pdf = new jsPDF({ unit: 'mm', format: [pageW, pageH] })
  for (const [index, card] of cards.entries()) {
    const slot = index % (cols * rows)
    if (index > 0 && slot === 0) pdf.addPage([pageW, pageH])
    if (slot === 0) drawCropMarks(pdf, left, top, cols, rows)
    const canvas = await renderCard(applyCard(template, card), assets)
    const x = left + (slot % cols) * CARD_WIDTH_MM
    const y = top + Math.floor(slot / cols) * CARD_HEIGHT_MM
    // JPEG keeps the file size reasonable; at 95% quality it's hard to tell apart.
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', x, y, CARD_WIDTH_MM, CARD_HEIGHT_MM)
    onProgress(index + 1)
  }
  pdf.save(`${slug(template.name)}-print-${paper.toLowerCase()}.pdf`)
}

// Short lines in the page margins, lined up with every cut.
function drawCropMarks(pdf: jsPDF, left: number, top: number, cols: number, rows: number) {
  const length = 5
  const gap = 1
  const right = left + cols * CARD_WIDTH_MM
  const bottom = top + rows * CARD_HEIGHT_MM
  pdf.setLineWidth(0.2)
  pdf.setDrawColor(0)
  for (let c = 0; c <= cols; c++) {
    const x = left + c * CARD_WIDTH_MM
    pdf.line(x, top - gap - length, x, top - gap)
    pdf.line(x, bottom + gap, x, bottom + gap + length)
  }
  for (let r = 0; r <= rows; r++) {
    const y = top + r * CARD_HEIGHT_MM
    pdf.line(left - gap - length, y, left - gap, y)
    pdf.line(right + gap, y, right + gap + length, y)
  }
}
