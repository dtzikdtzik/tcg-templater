// Card Conjurer writes formatting into text with codes in curly brackets:
// {i}italic{/i}, {bold}, {line} for a new line, {-} for a long dash, {u} for a
// blue mana symbol, {fontsize-5} to change the size, and many more.
//
// This app has its own, smaller set: *italic*, **bold**, a real line break,
// and {code} for an icon from the asset library (see render/icons.ts). So we
// translate the codes we have an equivalent for, and drop the rest (mostly
// fine-tuning like font size or nudging text left and right).

export type ConvertOptions = {
  // What {cardname} turns into.
  cardName?: string
  // Given a code like "u" or "2/u", returns the icon code to write instead
  // (so "{u}" stays "{u}"), or undefined when it isn't a symbol.
  symbol?: (code: string) => string | undefined
  // Extra codes Card Conjurer fills in itself, like {year} or {artist}.
  values?: Record<string, string>
  // For mana costs: Card Conjurer reads letters and numbers there as symbols
  // even without brackets, so "2u" and "{2}{u}" look the same.
  looseSymbols?: boolean
}

// The symbol codes in a mana cost written without brackets: "1}r}r" -> 1, r, r.
export function looseCodes(text: string): string[] {
  return text.match(/\d+|[a-z]/gi)?.map((c) => c.toLowerCase()) ?? []
}

// Letters that mean something to this app's text (*italic*, __underline__)
// get a backslash in front, so they show up as they are.
function escapeText(text: string) {
  return text.replace(/([*_{])/g, '\\$1')
}

export function convertText(raw: string, options: ConvertOptions = {}): string {
  let out = ''
  let italic = false
  let bold = false

  const setItalic = (on: boolean) => {
    if (on !== italic) out += '*'
    italic = on
  }
  const setBold = (on: boolean) => {
    if (on !== bold) out += '**'
    bold = on
  }

  // Splits "Draw {i}two{/i} cards" into text and the codes between it.
  const parts = raw.replace(/\r\n?/g, '\n').split(/(\{[^{}]*\})/)
  for (const part of parts) {
    if (!part) continue
    if (!part.startsWith('{') || !part.endsWith('}')) {
      if (options.looseSymbols) {
        for (const code of looseCodes(part)) {
          const symbol = options.symbol?.(code)
          out += symbol ? `{${symbol}}` : escapeText(code.toUpperCase())
        }
      } else {
        out += escapeText(part)
      }
      continue
    }
    const code = part.slice(1, -1).trim().toLowerCase()
    switch (code) {
      case 'i': setItalic(true); break
      case '/i': setItalic(false); break
      case 'bold': setBold(true); break
      case '/bold': setBold(false); break
      case 'line': case 'lns': case 'linenospace': out += '\n'; break
      // A divider line, then (for flavor text) italics until the end.
      case 'divider': case 'flavor':
        setItalic(false)
        out += '\n'
        if (code === 'flavor') setItalic(true)
        break
      case '-': out += '—'; break
      case 'cardname': out += escapeText(options.cardName ?? ''); break
      default: {
        const value = options.values?.[code]
        if (value !== undefined) {
          out += escapeText(value)
          break
        }
        const symbol = code && options.symbol?.(code)
        if (symbol) out += `{${symbol}}`
        // Anything else is a layout tweak with no equivalent here: dropped.
      }
    }
  }
  // Card Conjurer lets {i} run to the end of the text; we need to close it.
  setItalic(false)
  setBold(false)
  // A closing marker right after a line break looks odd and does nothing.
  // No spaces at the start of a line (Card Conjurer skips those too).
  return out.replace(/\n(\*+)$/, '$1\n').replace(/(^|\n)(\**) +/g, '$1$2').trimEnd()
}

// All the {codes} in a piece of text, lower case, e.g. ["u", "1", "i"].
export function codesIn(raw: string, loose = false): string[] {
  const codes = [...raw.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1].trim().toLowerCase())
  if (loose) codes.push(...raw.split(/\{[^{}]*\}/).flatMap(looseCodes))
  return codes
}
