import { type ReactNode, useRef, useState } from 'react'
import { CardCanvas } from '../editor/CardCanvas'
import { pickFiles } from '../editor/storage'
import type { Template } from '../editor/types'
import type { Asset } from '../library/types'
import { IconPicker } from '../panels/IconPicker'
import { insertAtCursor } from '../panels/insertAtCursor'
import { applyCard, cardsToRows, cardTitle, createCard, fieldElements, newCardId, rowsToCards } from '../project/cards'
import { parseCsv, toCsv } from '../project/csv'
import { downloadBlob } from '../project/storage'
import type { Card } from '../project/types'
import type { PaperSize } from '../render/exportCards'

// The export code (and the PDF and zip libraries it uses) is fairly big, so it's
// only downloaded the first time you export. This is called "code splitting".
const loadExporter = () => import('../render/exportCards')

type Props = {
  template: Template
  cards: Card[]
  assets: Asset[]
  assetsById: Map<string, Asset>
  selectedCardId: string | null
  onSelectCard: (id: string | null) => void
  // Changes the card list. `mergeKey` merges quick edits into one undo step.
  onChangeCards: (update: (cards: Card[]) => Card[], mergeKey?: string) => void
  onEditTemplate: () => void
  // Shown under the preview: keywords and notes for the selected card.
  previewExtras?: ReactNode
}

// The Cards screen: a spreadsheet-like table with one row per card and one
// column per field, a live preview of the selected card, and exports.
export function CardsView(props: Props) {
  const { template, cards, assets, assetsById, selectedCardId, onSelectCard, onChangeCards } = props
  const [busy, setBusy] = useState<string | null>(null)
  const [paper, setPaper] = useState<PaperSize>('A4')
  // The text cell you were last typing in, so "Insert icon" knows where to
  // write. A ref, because changing it doesn't need to redraw anything...
  const lastTextCell = useRef<{ box: HTMLTextAreaElement; cardId: string; fieldId: string } | null>(null)
  // ...except the button, which is greyed out until there is such a cell.
  const [hasTextCell, setHasTextCell] = useState(false)
  const fields = fieldElements(template)
  const selectedIndex = cards.findIndex((c) => c.id === selectedCardId)
  const selectedCard = cards[selectedIndex]

  if (fields.length === 0) {
    return (
      <div className="cards-empty">
        <h2>This template has no fields yet</h2>
        <p className="hint">
          Fields are the parts that change from card to card, like a name or cost. In Design, select a text or image
          element and tick “Changes per card”.
        </p>
        <button type="button" onClick={props.onEditTemplate}>Go to Design</button>
      </div>
    )
  }

  function addCard() {
    const card = createCard(template)
    onChangeCards((list) => [...list, card])
    onSelectCard(card.id)
  }

  function duplicateCard() {
    if (!selectedCard) return
    const copy = { id: newCardId(), values: { ...selectedCard.values } }
    onChangeCards((list) => {
      const next = [...list]
      next.splice(selectedIndex + 1, 0, copy)
      return next
    })
    onSelectCard(copy.id)
  }

  function deleteCard() {
    if (!selectedCard) return
    onChangeCards((list) => list.filter((c) => c.id !== selectedCard.id))
    const neighbour = cards[selectedIndex + 1] ?? cards[selectedIndex - 1]
    onSelectCard(neighbour?.id ?? null)
  }

  function setValue(cardId: string, fieldId: string, value: string) {
    onChangeCards(
      (list) => list.map((c) => (c.id === cardId ? { ...c, values: { ...c.values, [fieldId]: value } } : c)),
      `${cardId}:${fieldId}`,
    )
  }

  function exportCsv() {
    // An invisible marker (a "byte order mark") at the start tells Excel the
    // file is UTF-8, so accented letters and symbols like — survive.
    const text = '\uFEFF' + toCsv(cardsToRows(template, cards, assetsById))
    downloadBlob(new Blob([text], { type: 'text/csv' }), `${template.name || 'cards'}.csv`)
  }

  async function importCsv() {
    const [file] = await pickFiles('.csv,text/csv')
    if (!file) return
    const rows = parseCsv((await file.text()).replace(/^\uFEFF/, ''))
    const result = rowsToCards(rows, template, cards, assets)
    onChangeCards(() => result.cards)
    alert([`Updated ${result.updated} and added ${result.added} card(s).`, ...result.warnings].join('\n'))
  }

  // Runs a slow export while showing progress, and reports any error.
  async function run(label: string, task: (progress: (done: number) => void) => Promise<void>) {
    setBusy(label)
    try {
      await task((done) => setBusy(`${label} ${done}/${cards.length}`))
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Export failed.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <section className="cards-table-area">
        <div className="cards-actions">
          <button type="button" onClick={addCard}>+ New card</button>
          <button type="button" onClick={duplicateCard} disabled={!selectedCard}>Duplicate</button>
          <button type="button" className="danger" onClick={deleteCard} disabled={!selectedCard}>Delete</button>
          <IconPicker disabled={!hasTextCell} onInsert={(token) => {
            const cell = lastTextCell.current
            if (cell?.box.isConnected) insertAtCursor(cell.box, token, (text) => setValue(cell.cardId, cell.fieldId, text))
          }} />
          <span className="spacer" />
          <button type="button" onClick={importCsv} title="Update or add cards from a spreadsheet">Import CSV…</button>
          <button type="button" onClick={exportCsv} disabled={cards.length === 0}
            title="Open in Excel, Google Sheets or LibreOffice">Export CSV</button>
        </div>

        {cards.length === 0 ? (
          <p className="hint">No cards yet. Click “+ New card”, or import a spreadsheet.</p>
        ) : (
          <div className="table-scroll">
            <table className="cards-table">
              <thead>
                <tr>
                  <th>#</th>
                  {fields.map((el) => (
                    <th key={el.id}>
                      {el.field!.name} <span className="badge">{el.field!.kind}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cards.map((card, index) => (
                  <tr key={card.id} className={card.id === selectedCardId ? 'selected' : undefined}
                    onFocus={() => onSelectCard(card.id)} onClick={() => onSelectCard(card.id)}>
                    <td className="row-number">{index + 1}</td>
                    {fields.map((el) => (
                      <td key={el.id}>
                        <CellEditor
                          kind={el.field!.kind}
                          value={card.values[el.id] ?? ''}
                          assets={assets}
                          onChange={(value) => setValue(card.id, el.id, value)}
                          onFocusText={(box) => {
                            lastTextCell.current = { box, cardId: card.id, fieldId: el.id }
                            setHasTextCell(true)
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="hint">
          {cards.length} card{cards.length === 1 ? '' : 's'}. Changes to the template in Design apply to every card.
        </p>
      </section>

      <aside className="panel cards-preview">
        <h2>{selectedCard ? cardTitle(template, selectedCard, selectedIndex) : 'Preview'}</h2>
        {selectedCard ? (
          <CardCanvas template={applyCard(template, selectedCard)} pixelsPerMm={4.2} readOnly />
        ) : (
          <p className="hint">Select a card to preview it.</p>
        )}
        {props.previewExtras}

        <h3>Export</h3>
        <div className="export-buttons">
          <button type="button" disabled={!selectedCard || !!busy}
            onClick={() => run('Rendering', async () =>
              (await loadExporter()).downloadCardPng(template, selectedCard, selectedIndex, assetsById))}>
            This card as PNG
          </button>
          <button type="button" disabled={cards.length === 0 || !!busy}
            onClick={() => run('Rendering', async (p) =>
              (await loadExporter()).downloadAllPngs(template, cards, assetsById, p))}>
            All cards as PNGs (.zip)
          </button>
          <div className="export-row">
            <button type="button" disabled={cards.length === 0 || !!busy}
              onClick={() => run('Building PDF', async (p) =>
                (await loadExporter()).downloadPrintPdf(template, cards, assetsById, paper, p))}>
              Print sheets (PDF)
            </button>
            <select value={paper} onChange={(e) => setPaper(e.target.value as PaperSize)} title="Paper size">
              <option value="A4">A4</option>
              <option value="Letter">Letter</option>
            </select>
          </div>
        </div>
        <p className="hint">
          {busy ?? `PNGs are 300 dpi (${template.landscape ? '1039 × 744' : '744 × 1039'} px). PDF sheets fit as many cards`
            + ' per page as they can at real size, with crop marks.'}
        </p>
      </aside>
    </>
  )
}

type CellProps = {
  kind: string
  value: string
  assets: Asset[]
  onChange: (value: string) => void
  onFocusText: (box: HTMLTextAreaElement) => void
}

// The input inside one table cell, depending on the field's kind.
function CellEditor({ kind, value, assets, onChange, onFocusText }: CellProps) {
  if (kind === 'image') {
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">(none)</option>
        {assets.map((a) => (
          <option key={a.id} value={a.id}>{a.name}</option>
        ))}
      </select>
    )
  }
  if (kind === 'number') {
    return <input type="number" value={value} onChange={(e) => onChange(e.target.value)} />
  }
  return <textarea rows={1} value={value} onChange={(e) => onChange(e.target.value)}
    onFocus={(e) => onFocusText(e.currentTarget)} />
}
