import { PT_TO_MM } from '../editor/card'
import type { TextElement } from '../editor/types'

// Lays out a text element ourselves, word by word, instead of letting Konva
// wrap it. That's what makes *mixed* styles possible: one word bold, the
// next italic. It also draws underlines and strike-throughs as thin
// rectangles, which stay accurate at any size (Konva rounds them to whole
// units, and our units are millimetres, so they came out wrong).

// A piece of text that shares one style. When `icon` is set, the piece is a
// picture from the asset library (its asset id) instead of letters, and
// `text` keeps what was typed, like "{Flame}".
export type Run = { text: string; bold: boolean; italic: boolean; underline: boolean; icon?: string }

// Looks up the asset for the name inside {curly brackets}, or undefined if
// there's none. See render/icons.ts.
export type IconFinder = (name: string) => string | undefined

// One piece of laid-out text: where it goes and how it looks.
export type PlacedRun = Run & { x: number; y: number; width: number }

export type TextLayout = {
  runs: PlacedRun[]
  lineHeight: number
  fontSize: number
  // True when some lines didn't fit in the box and were left out.
  overflow: boolean
}

// How big an icon in the text is, compared with the font size, and the small
// gap on each side of it.
export const ICON_SCALE = 1
const ICON_GAP = 0.06

// ----- Inline formatting: **bold**, *italic*, __underline__ -----

const MARKERS = [
  { mark: '**', style: 'bold' },
  { mark: '__', style: 'underline' },
  { mark: '*', style: 'italic' },
] as const

// Splits text into runs by reading markers, a tiny version of Markdown.
// "Gains **Flying**." becomes [Gains ][Flying (bold)][.]
// A marker with no partner later on is kept as an ordinary character, and a
// backslash in front of one (\*) always shows it as-is.
//
// With `findIcon`, a name in curly brackets that matches an asset, like
// {Flame}, becomes an icon run. Brackets that match nothing stay as text.
export function parseInline(text: string, findIcon?: IconFinder): Run[] {
  const runs: Run[] = []
  const style = { bold: false, italic: false, underline: false }
  let current = ''
  const flush = () => {
    if (current) runs.push({ text: current, ...style })
    current = ''
  }

  for (let i = 0; i < text.length; ) {
    if (text[i] === '\\' && (text[i + 1] === '{' || MARKERS.some((m) => text.startsWith(m.mark[0], i + 1)))) {
      current += text[i + 1]
      i += 2
      continue
    }
    if (text[i] === '{' && findIcon) {
      const close = text.indexOf('}', i)
      const name = close === -1 ? '' : text.slice(i + 1, close)
      const icon = name && !/[{\n]/.test(name) ? findIcon(name) : undefined
      if (icon) {
        flush()
        runs.push({ text: `{${name}}`, ...style, icon })
        i = close + 1
        continue
      }
    }
    const marker = MARKERS.find((m) => text.startsWith(m.mark, i))
    // Turn a style on only if a closing marker follows; always allow turning it off.
    if (marker && (style[marker.style] || text.indexOf(marker.mark, i + marker.mark.length) !== -1)) {
      flush()
      style[marker.style] = !style[marker.style]
      i += marker.mark.length
      continue
    }
    current += text[i]
    i++
  }
  flush()
  return runs
}

// The text without its markers, for places that show plain text (like titles).
export function stripInline(text: string): string {
  return parseInline(text).map((r) => r.text).join('')
}

// ----- Measuring -----

let context: CanvasRenderingContext2D | null = null

// Wraps font names that contain spaces in quotes, as CSS needs ("Times New Roman").
function quoteFamily(family: string) {
  return family
    .split(',')
    .map((f) => f.trim())
    .map((f) => (f.includes(' ') && !/["']/.test(f) ? `"${f}"` : f))
    .join(', ')
}

// The same text Konva uses to pick a font, e.g. "italic bold 3.5px Georgia".
export function fontStyleOf(run: { bold: boolean; italic: boolean }) {
  return [run.italic && 'italic', run.bold && 'bold'].filter(Boolean).join(' ') || 'normal'
}

function measure(text: string, run: Run, el: TextElement, fontSize: number) {
  if (run.icon) return fontSize * (ICON_SCALE + 2 * ICON_GAP)
  context ??= document.createElement('canvas').getContext('2d')
  if (!context) return text.length * fontSize * 0.5
  context.font = `${fontStyleOf(run)} normal ${fontSize}px ${quoteFamily(el.fontFamily)}`
  return context.measureText(text).width + (el.letterSpacing ?? 0) * [...text].length
}

// ----- Layout -----

type Piece = Run & { width: number }

export function layoutText(el: TextElement, findIcon?: IconFinder): TextLayout {
  let fontSize = el.fontSize * PT_TO_MM
  let layout = layoutAtSize(el, fontSize, findIcon)
  // "Shrink to fit": try smaller and smaller sizes until everything fits,
  // down to a fifth of the chosen size.
  if (el.shrinkToFit) {
    const smallest = fontSize * 0.2
    while (layout.overflow && fontSize * 0.95 >= smallest) {
      fontSize *= 0.95
      layout = layoutAtSize(el, fontSize, findIcon)
    }
  }
  return layout
}

function layoutAtSize(el: TextElement, fontSize: number, findIcon?: IconFinder): TextLayout {
  const lineHeight = fontSize * (el.lineHeight ?? 1)
  const text = el.uppercase ? el.text.toUpperCase() : el.text
  // The element-wide Bold/Italic/Underline buttons apply on top of the markers.
  const runs = parseInline(text, findIcon).map((r) => ({
    ...r,
    bold: r.bold || el.bold,
    italic: r.italic || el.italic,
    underline: r.underline || !!el.underline,
  }))

  // Break runs into words, spaces and line breaks, each keeping its style.
  const pieces: (Piece | 'newline')[] = []
  for (const run of runs) {
    if (run.icon) {
      pieces.push({ ...run, width: measure('', run, el, fontSize) })
      continue
    }
    for (const part of run.text.split(/(\n| +)/)) {
      if (part === '\n') pieces.push('newline')
      else if (part) pieces.push({ ...run, text: part, width: measure(part, run, el, fontSize) })
    }
  }

  // Fill lines greedily: add words until the next one wouldn't fit.
  const lines: Piece[][] = [[]]
  let lineWidth = 0
  // True when the current line began because the previous one was full
  // (rather than because of a line break you typed).
  let wrapped = false
  const newLine = (isWrap: boolean) => {
    lines.push([])
    lineWidth = 0
    wrapped = isWrap
  }
  pieces.forEach((piece, index) => {
    if (piece === 'newline') {
      newLine(false)
      return
    }
    const line = lines[lines.length - 1]
    const isSpace = piece.text.trim() === ''
    if (isSpace && line.length === 0 && wrapped) return // no spaces at the start of a wrapped line
    // A word can be made of several pieces, like "{Flame}." or "**Fly**ing".
    // Lines only break at spaces, so the whole word moves down together.
    const startsWord = line.length === 0 || line[line.length - 1].text.trim() === ''
    if (!isSpace && line.length > 0) {
      const wordTooLong = startsWord ? lineWidth + wordWidth(pieces, index) > el.width
        // A word longer than the whole line has to be broken somewhere.
        : lineWidth + piece.width > el.width && line.every((p) => p.text.trim() !== '')
      if (wordTooLong) newLine(true)
    }
    splitLongWord(piece, el, fontSize).forEach((part, i) => {
      if (i > 0) newLine(true)
      lines[lines.length - 1].push(part)
      lineWidth += part.width
    })
  })

  // Like Konva: drop lines that don't fit in the box (but always keep one).
  const fitting = Math.max(1, Math.floor((el.height + 0.001) / lineHeight))
  const shown = lines.slice(0, fitting)
  const overflow = lines.slice(fitting).some((line) => line.some((p) => p.text.trim() !== ''))

  const totalHeight = shown.length * lineHeight
  const top = el.verticalAlign === 'middle' ? (el.height - totalHeight) / 2
    : el.verticalAlign === 'bottom' ? el.height - totalHeight : 0

  const placed: PlacedRun[] = []
  shown.forEach((line, index) => {
    // Spaces at the end of a line don't count when centring or right-aligning.
    while (line.length > 0 && line[line.length - 1].text.trim() === '') line.pop()
    const width = line.reduce((sum, p) => sum + p.width, 0)
    let x = el.align === 'center' ? (el.width - width) / 2 : el.align === 'right' ? el.width - width : 0
    const y = top + index * lineHeight
    for (const piece of line) {
      // Neighbouring pieces with the same style are joined into one, so an
      // underline runs smoothly under the spaces between words.
      const last = placed[placed.length - 1]
      if (last && last.y === y && sameStyle(last, piece)) {
        last.text += piece.text
        last.width += piece.width
      } else {
        placed.push({ ...piece, x, y })
      }
      x += piece.width
    }
  })
  return { runs: placed, lineHeight, fontSize, overflow }
}

// The width of the word that starts at pieces[index]: that piece and every
// piece after it up to the next space or line break.
function wordWidth(pieces: (Piece | 'newline')[], index: number) {
  let width = 0
  for (let i = index; i < pieces.length; i++) {
    const piece = pieces[i]
    if (piece === 'newline' || piece.text.trim() === '') break
    width += piece.width
  }
  return width
}

function sameStyle(a: Run, b: Run) {
  // Icons are never joined with anything: each one is drawn on its own.
  if (a.icon || b.icon) return false
  return a.bold === b.bold && a.italic === b.italic && a.underline === b.underline
}

// A word wider than the whole box is broken between letters, as Konva does.
function splitLongWord(piece: Piece, el: TextElement, fontSize: number): Piece[] {
  if (piece.width <= el.width || piece.text.trim() === '' || piece.icon) return [piece]
  const parts: Piece[] = []
  let current = ''
  for (const char of piece.text) {
    if (current && measure(current + char, piece, el, fontSize) > el.width) {
      parts.push({ ...piece, text: current, width: measure(current, piece, el, fontSize) })
      current = ''
    }
    current += char
  }
  if (current) parts.push({ ...piece, text: current, width: measure(current, piece, el, fontSize) })
  return parts
}

// Where the text's baseline sits inside a line, measured from the line's top.
// This copies how Konva places a single line of text, so our underlines line
// up with the letters Konva draws.
export function baselineOffset(el: TextElement, fontSize: number, lineHeight: number) {
  context ??= document.createElement('canvas').getContext('2d')
  if (!context) return lineHeight / 2 + fontSize * 0.35
  context.font = `normal normal ${fontSize}px ${quoteFamily(el.fontFamily)}`
  const m = context.measureText('M')
  const ascent = m.fontBoundingBoxAscent ?? m.actualBoundingBoxAscent
  const descent = m.fontBoundingBoxDescent ?? m.actualBoundingBoxDescent
  return (ascent - descent) / 2 + lineHeight / 2
}
