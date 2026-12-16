import { useEffect, useRef, useState } from 'react'
import type { Note, NoteTarget } from '../project/types'
import { formatKeys } from '../shortcuts'
import { newId } from './model'

type Props = {
  // What the note will be about, picked from what you were looking at.
  about?: NoteTarget
  aboutLabel?: string | null
  tags: string[]
  onSave: (note: Note) => void
  onClose: () => void
}

// The small pop-up for jotting down a thought without leaving what you're
// doing. Opened with the ✎ Note button or the N key, on any tab.
export function QuickNoteDialog({ about, aboutLabel, tags, onSave, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState('')
  const [chosen, setChosen] = useState<string[]>([])
  const [attached, setAttached] = useState(!!about)
  const [newTag, setNewTag] = useState('')
  const textBox = useRef<HTMLTextAreaElement>(null)

  // Open as a pop-up, with the cursor in the text box so you can start
  // typing right away. (showModal() on its own would focus the ✕ button.)
  useEffect(() => {
    ref.current?.showModal()
    textBox.current?.focus()
  }, [])

  const toggle = (tag: string) =>
    setChosen((list) => (list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag]))

  function save() {
    if (!text.trim()) return
    onSave({
      id: newId('note'),
      text: text.trim(),
      tags: chosen,
      done: false,
      created: Date.now(),
      about: attached ? about : undefined,
    })
  }

  function addTag() {
    const tag = newTag.trim().toLowerCase()
    if (tag && !chosen.includes(tag)) setChosen([...chosen, tag])
    setNewTag('')
  }

  return (
    <dialog ref={ref} className="note-dialog" onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}>
      <div className="shortcuts-header">
        <h2>Quick note</h2>
        <button type="button" onClick={onClose} aria-label="Close">✕</button>
      </div>

      {about && aboutLabel && (
        <p className="note-about">
          {attached ? (
            <>About <strong>{aboutLabel}</strong>{' '}
              <button type="button" className="link-button" onClick={() => setAttached(false)}>make it general</button></>
          ) : (
            <>A general note.{' '}
              <button type="button" className="link-button" onClick={() => setAttached(true)}>
                Attach to {aboutLabel}
              </button></>
          )}
        </p>
      )}

      <textarea ref={textBox} rows={4} value={text} placeholder={`What came up? (${formatKeys('Mod+Enter')} saves)`}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            save()
          }
        }} />

      <div className="tag-list">
        {[...new Set([...tags, ...chosen])].map((tag) => (
          <button key={tag} type="button" className="tag" aria-pressed={chosen.includes(tag)} onClick={() => toggle(tag)}>
            {tag}
          </button>
        ))}
        <input className="new-tag" value={newTag} placeholder="+ tag" size={8}
          onChange={(e) => setNewTag(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              addTag()
            }
          }}
          onBlur={addTag} />
      </div>

      <div className="panel-actions">
        <span className="spacer" />
        <button type="button" onClick={onClose}>Cancel</button>
        <button type="button" className="primary" onClick={save} disabled={!text.trim()}
          title={formatKeys('Mod+Enter')}>Save note</button>
      </div>
    </dialog>
  )
}
