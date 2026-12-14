import { useEffect, useRef, useState } from 'react'
import { pickFiles } from '../editor/storage'
import { IMPORT_FILE_TYPES, importCardConjurer, type ImportResult } from '../importers/cardconjurer'
import type { Asset } from '../library/types'

type Props = {
  library: Asset[]
  onImport: (result: ImportResult) => void
  onClose: () => void
}

type Progress = { done: number; total: number; label: string }

// The "Import…" button's pop-up: pick Card Conjurer files, watch the
// progress bar, then read how it went.
export function ImportDialog({ library, onImport, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const [files, setFiles] = useState<File[]>([])
  const [progress, setProgress] = useState<Progress | null>(null)
  const [notes, setNotes] = useState<string[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const busy = progress !== null && notes === null && error === null

  async function choose() {
    const picked = await pickFiles(IMPORT_FILE_TYPES, true)
    if (picked.length) {
      setFiles(picked)
      setNotes(null)
      setError(null)
      setProgress(null)
    }
  }

  async function run() {
    setProgress({ done: 0, total: 1, label: 'Reading files' })
    try {
      const result = await importCardConjurer(files, {
        existing: library,
        onProgress: (done, total, label) => setProgress({ done, total, label }),
      })
      onImport(result)
      setNotes(result.notes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while importing.')
    }
  }

  return (
    <dialog ref={ref} className="new-project-dialog import-dialog" onCancel={(e) => busy && e.preventDefault()}
      onClose={onClose}>
      <div className="shortcuts-header">
        <h2>Import from Card Conjurer</h2>
        <button type="button" onClick={onClose} disabled={busy} aria-label="Close">✕</button>
      </div>
      <p>You can import:</p>
      <ul className="import-kinds">
        <li><strong>.cardconjurer</strong> files from the Magic card maker (cardconjurer.app): use
          “Download all saved cards” there. Pick several files to combine them into one project.</li>
        <li><strong>.json</strong> cards and <strong>.cct</strong> templates from cardconjurer.com (“Save JSON” and
          “Save As Template”). Pick a card’s template too, if you have it.</li>
      </ul>
      <p className="hint">
        The import makes a new project, replacing the one you have open (Ctrl+Z brings it back). Frames and symbols
        are downloaded from a public copy of Card Conjurer on GitHub, and art from the links saved in your cards.
      </p>

      <div className="import-row">
        <button type="button" onClick={choose} disabled={busy}>Choose files…</button>
        <span className="hint">{files.length ? files.map((f) => f.name).join(', ') : 'No files chosen yet'}</span>
      </div>

      {progress && notes === null && error === null && (
        <div className="import-progress">
          <progress value={progress.done} max={progress.total} />
          <span className="hint">{progress.label}</span>
        </div>
      )}
      {error && <p className="warning-text">{error}</p>}
      {notes && (
        <div className="import-notes">
          <h3>Done!</h3>
          {notes.map((note, i) => <p key={i}>{note}</p>)}
        </div>
      )}

      <div className="import-row import-actions">
        {notes ? <button type="button" onClick={onClose}>Close</button> : (
          <button type="button" className="primary" onClick={run} disabled={busy || files.length === 0}>
            {busy ? 'Importing…' : 'Import'}
          </button>
        )}
      </div>
    </dialog>
  )
}
