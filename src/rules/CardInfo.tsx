import type { Card, Keyword, Note, NoteTarget, Project } from '../project/types'
import { cardText, keywordsIn, notesAbout } from './model'
import { NotesList } from './NotesList'
import { RichText } from './RichText'

type Props = {
  project: Project
  card: Card
  onKeyword: (keyword: Keyword) => void
  onChangeNote: (id: string, note: Note | null) => void
  onOpenTarget: (target: NoteTarget) => void
  onNewNote: (about: NoteTarget) => void
}

// Shown under the card preview on the Cards tab: the glossary's reminder
// text for each keyword on the card, and your notes about the card.
export function CardInfo({ project, card, onKeyword, onChangeNote, onOpenTarget, onNewNote }: Props) {
  const glossary = project.glossary ?? []
  const keywords = keywordsIn(cardText(project.template, card), glossary)
  const target: NoteTarget = { kind: 'card', id: card.id }
  const notes = notesAbout(project.notes ?? [], target)

  return (
    <div className="card-info">
      {keywords.length > 0 && (
        <>
          <h3>Keywords on this card</h3>
          <dl className="card-keywords">
            {keywords.map((k) => (
              <div key={k.id}>
                <dt><button type="button" className="keyword-link" onClick={() => onKeyword(k)}>{k.name}</button></dt>
                <dd>{k.text ? <RichText text={k.text} inline /> : <span className="hint">No reminder text yet.</span>}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <div className="notes-header">
        <h3>Notes on this card</h3>
        <button type="button" onClick={() => onNewNote(target)}>+ Note</button>
      </div>
      {notes.length > 0 && <NotesList notes={notes} project={project} onChange={onChangeNote} onOpen={onOpenTarget} />}
    </div>
  )
}
