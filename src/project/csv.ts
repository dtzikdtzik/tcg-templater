// CSV ("comma-separated values") is the simple table format that every
// spreadsheet app (Excel, Google Sheets, LibreOffice) can open and save.
// One line per row, commas between cells. Cells containing commas, quotes or
// line breaks are wrapped in "double quotes", and quotes inside are doubled.

export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')
}

function escapeCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

// Reads CSV text into rows of cells. It walks through the text one character
// at a time, remembering whether it's inside a quoted cell.
export function parseCsv(text: string): string[][] {
  // Spreadsheet apps in many European languages separate cells with ;
  // instead of , so we check which one the header line uses.
  const firstLine = text.slice(0, text.search(/\r?\n|$/))
  const separator = count(firstLine, ';') > count(firstLine, ',') ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') {
        quoted = false
      } else {
        cell += ch
      }
    } else if (ch === '"') {
      quoted = true
    } else if (ch === separator) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += ch
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  // Drop completely empty lines.
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

function count(text: string, ch: string) {
  return text.split(ch).length - 1
}
