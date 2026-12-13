import { jsPDF } from 'jspdf'
import JSZip from 'jszip'
import { cardSize } from '../editor/card'
import type { Template } from '../editor/types'
import type { Asset } from '../library/types'
import { applyCard, cardTitle } from '../project/cards'
import { downloadBlob } from '../project/storage'
import type { Card } from '../project/types'
import { canvasToBlob, renderDrawing } from './draw'

// Draws one card onto a fresh <canvas>, using plain Konva (no React), so it
// works off-screen. It uses the same shapesFor() as the editor, so exports
// look exactly like the preview.
export function renderCard(template: Template, assets: Map<string, Asset>): Promise<HTMLCanvasElement> {
  // Exports are full rectangles: printers cut the corners afterwards.
  return renderDrawing({ ...template, ...cardSize(template) }, assets)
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

// Room left at each page edge for the crop marks (see drawCropMarks).
const PAGE_MARGIN_MM = 6

// A printable PDF: as many cards per page as fit at true size (3 × 3 for
// portrait cards on A4 or Letter), with crop marks in the margins showing
// where to cut.
export async function downloadPrintPdf(template: Template, cards: Card[], assets: Map<string, Asset>,
  paper: PaperSize, onProgress: (done: number) => void) {
  const { width: pageW, height: pageH } = PAPER_MM[paper]
  const size = cardSize(template)
  const cols = Math.floor((pageW - 2 * PAGE_MARGIN_MM) / size.width)
  const rows = Math.floor((pageH - 2 * PAGE_MARGIN_MM) / size.height)
  const gridW = cols * size.width
  const gridH = rows * size.height
  const left = (pageW - gridW) / 2
  const top = (pageH - gridH) / 2

  const pdf = new jsPDF({ unit: 'mm', format: [pageW, pageH] })
  for (const [index, card] of cards.entries()) {
    const slot = index % (cols * rows)
    if (index > 0 && slot === 0) pdf.addPage([pageW, pageH])
    if (slot === 0) drawCropMarks(pdf, left, top, cols, rows, size)
    const canvas = await renderCard(applyCard(template, card), assets)
    const x = left + (slot % cols) * size.width
    const y = top + Math.floor(slot / cols) * size.height
    // JPEG keeps the file size reasonable; at 95% quality it's hard to tell apart.
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', x, y, size.width, size.height)
    onProgress(index + 1)
  }
  pdf.save(`${slug(template.name)}-print-${paper.toLowerCase()}.pdf`)
}

// Short lines in the page margins, lined up with every cut.
function drawCropMarks(pdf: jsPDF, left: number, top: number, cols: number, rows: number,
  card: { width: number; height: number }) {
  const length = 5
  const gap = 1
  const right = left + cols * card.width
  const bottom = top + rows * card.height
  pdf.setLineWidth(0.2)
  pdf.setDrawColor(0)
  for (let c = 0; c <= cols; c++) {
    const x = left + c * card.width
    pdf.line(x, top - gap - length, x, top - gap)
    pdf.line(x, bottom + gap, x, bottom + gap + length)
  }
  for (let r = 0; r <= rows; r++) {
    const y = top + r * card.height
    pdf.line(left - gap - length, y, left - gap, y)
    pdf.line(right + gap, y, right + gap + length, y)
  }
}
