import { useState } from 'react'
import type { Note, NoteTarget, Project } from '../project/types'
import { targetLabel } from './model'

type Props = {
  notes: Note[]
  project: Project
  // Changes one note, or removes it when given null.
  onChange: (id: string, note: Note | null) => void
  // Jumps to what a note is about.
  onOpen?: (target: NoteTarget) => void
  // When set, each note gets a button that copies it into the open rules section.
  onAddToRules?: (note: Note) => void
  // Show the open / done / all and tag filters (for the long list).
  filters?: boolean
}

// A list of design notes, used on the Rules tab and under the card preview.
export function NotesList({ notes, project, onChange, onOpen, onAddToRules, filters }: Props) {
  const [show, setShow] = useState<'open' | 'done' | 'all'>('open')
  const [tag, setTag] = useState<string | null>(null)

  const tags = [...new Set(notes.flatMap((n) => n.tags))]
  const visible = notes
    .filter((n) => !filters || show === 'all' || n.done === (show === 'done'))
    .filter((n) => !filters || !tag || n.tags.includes(tag))
    // Newest first.
    .sort((a, b) => b.created - a.created)

  return (
    <div className="notes-list">
      {filters && (
        <div className="notes-filters">
          <select value={show} onChange={(e) => setShow(e.target.value as typeof show)} aria-label="Which notes">
            <option value="open">Open ({notes.filter((n) => !n.done).length})</option>
            <option value="done">Done ({notes.filter((n) => n.done).length})</option>
            <option value="all">All ({notes.length})</option>
          </select>
          {tags.map((t) => (
            <button key={t} type="button" className="tag" aria-pressed={tag === t}
              onClick={() => setTag(tag === t ? null : t)}>{t}</button>
          ))}
        </div>
      )}

      {visible.length === 0 && <p className="hint">{notes.length === 0 ? 'No notes yet.' : 'No notes match.'}</p>}

      {visible.map((note) => {
        const label = note.about && targetLabel(note.about, project)
        return (
          <div key={note.id} className={note.done ? 'note done' : 'note'}>
            <p className="note-text">{note.text}</p>
            <div className="note-meta">
              {note.tags.map((t) => <span key={t} className="tag small">{t}</span>)}
              {note.about && (label
                ? <button type="button" className="link-button" onClick={() => onOpen?.(note.about!)}>{label}</button>
                : <span className="hint">(about something deleted)</span>)}
              <span className="hint">{new Date(note.created).toLocaleDateString()}</span>
            </div>
            <div className="note-actions">
              <button type="button" onClick={() => onChange(note.id, { ...note, done: !note.done })}
                title={note.done ? 'Open it again' : 'Mark as done'}>
                {note.done ? '↺ Reopen' : '✓ Done'}
              </button>
              {onAddToRules && (
                <button type="button" onClick={() => onAddToRules(note)} title="Copy this note into the open rules section">
                  → Rules
                </button>
              )}
              <button type="button" className="danger" aria-label="Delete note" title="Delete note"
                onClick={() => confirm('Delete this note?') && onChange(note.id, null)}>✕</button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
