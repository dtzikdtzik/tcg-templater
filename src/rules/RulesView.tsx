import { useEffect, useMemo, useRef } from 'react'
import { cardTitle } from '../project/cards'
import { downloadBlob } from '../project/storage'
import type { Keyword, Note, NoteTarget, Project, RuleSection } from '../project/types'
import { IconPicker } from '../panels/IconPicker'
import { insertAtCursor } from '../panels/insertAtCursor'
import { keywordUsage, newId, notesAbout, outlineSections, rulebookMarkdown, suggestedKeywords } from './model'
import { NotesList } from './NotesList'
import { RichText } from './RichText'

// Which page of the Rules tab is showing: one rules section, or the glossary
// (optionally scrolled to one keyword).
export type RulesPage = { kind: 'section'; id: string } | { kind: 'glossary'; keywordId?: string } | null

type Props = {
  project: Project
  // Changes the project. `mergeKey` merges quick edits (typing) into one undo step.
  onChange: (update: (p: Project) => Project, mergeKey?: string) => void
  page: RulesPage
  onPage: (page: RulesPage) => void
  onOpenTarget: (target: NoteTarget) => void
  onNewNote: (about?: NoteTarget) => void
}

// The Rules tab: the rulebook's sections on the left, the open section (or
// the keyword glossary) in the middle, and your design notes on the right.
export function RulesView({ project, onChange, page, onPage, onOpenTarget, onNewNote }: Props) {
  const rules = project.rules ?? []
  const glossary = project.glossary ?? []
  const notes = project.notes ?? []
  const section = page?.kind === 'section' ? rules.find((s) => s.id === page.id) : undefined
  const sectionIndex = section ? rules.indexOf(section) : -1
  const textBox = useRef<HTMLTextAreaElement>(null)

  // Small helpers that change one part of the project.
  const setRules = (update: (r: RuleSection[]) => RuleSection[], key?: string) =>
    onChange((p) => ({ ...p, rules: update(p.rules ?? []) }), key && `rules:${key}`)
  const setGlossary = (update: (g: Keyword[]) => Keyword[], key?: string) =>
    onChange((p) => ({ ...p, glossary: update(p.glossary ?? []) }), key && `glossary:${key}`)
  const setNote = (id: string, note: Note | null) =>
    onChange((p) => ({
      ...p,
      notes: (p.notes ?? []).flatMap((n) => (n.id !== id ? [n] : note ? [note] : [])),
    }))

  const editSection = (patch: Partial<RuleSection>, key: string) =>
    section && setRules((list) => list.map((s) => (s.id === section.id ? { ...s, ...patch } : s)), `${section.id}:${key}`)

  function addSection() {
    const added = { id: newId('rule'), title: 'New section', text: '' }
    setRules((list) => {
      // Goes right after the open section, or at the end.
      const at = sectionIndex === -1 ? list.length : sectionIndex + 1
      return [...list.slice(0, at), added, ...list.slice(at)]
    })
    onPage({ kind: 'section', id: added.id })
  }

  function startOutline() {
    const outline = outlineSections()
    setRules(() => outline)
    onPage({ kind: 'section', id: outline[0].id })
  }

  function moveSection(direction: -1 | 1) {
    const to = sectionIndex + direction
    if (!section || to < 0 || to >= rules.length) return
    setRules((list) => {
      const next = [...list]
      ;[next[sectionIndex], next[to]] = [next[to], next[sectionIndex]]
      return next
    })
  }

  function deleteSection() {
    if (!section || !confirm(`Delete the section “${section.title}”?`)) return
    setRules((list) => list.filter((s) => s.id !== section.id))
    const neighbour = rules[sectionIndex + 1] ?? rules[sectionIndex - 1]
    onPage(neighbour ? { kind: 'section', id: neighbour.id } : null)
  }

  // "→ Rules" on a note: adds it as a bullet point at the end of the open section.
  function addNoteToRules(note: Note) {
    if (!section) return
    const text = section.text.trimEnd()
    editSection({ text: `${text}${text ? '\n' : ''}- ${note.text.replace(/\n+/g, ' ')}` }, 'note')
  }

  function downloadMarkdown() {
    const name = project.template.name || 'rules'
    downloadBlob(new Blob([rulebookMarkdown(project)], { type: 'text/markdown' }), `${name} rules.md`)
  }

  const openKeyword = (keyword: Keyword) => onPage({ kind: 'glossary', keywordId: keyword.id })

  return (
    <>
      <aside className="panel panel-left rules-contents">
        <h2>Rulebook</h2>
        {rules.length === 0 ? (
          <>
            <p className="hint">No rules yet. Start from the chapters most card games have, or from an empty page.</p>
            <div className="button-row">
              <button type="button" className="primary" onClick={startOutline}>Start with an outline</button>
              <button type="button" onClick={addSection}>+ Empty section</button>
            </div>
          </>
        ) : (
          <>
            <ol className="rules-toc">
              {rules.map((s) => (
                <li key={s.id}>
                  <button type="button" aria-current={s.id === section?.id}
                    onClick={() => onPage({ kind: 'section', id: s.id })}>
                    {s.title || 'Untitled'}
                    {notesAbout(notes, { kind: 'rule', id: s.id }).some((n) => !n.done) && (
                      <span className="note-dot" title="Has open notes" />
                    )}
                  </button>
                </li>
              ))}
            </ol>
            <button type="button" onClick={addSection}>+ Section</button>
          </>
        )}

        <h3>Glossary</h3>
        <ul className="rules-toc">
          <li>
            <button type="button" aria-current={page?.kind === 'glossary'} onClick={() => onPage({ kind: 'glossary' })}>
              Keywords ({glossary.length})
            </button>
          </li>
        </ul>

        <h3>Export</h3>
        <div className="export-buttons">
          <button type="button" onClick={downloadMarkdown} disabled={rules.length + glossary.length === 0}
            title="A text file that Word, Google Docs and most note apps can open">
            Download as Markdown
          </button>
          <button type="button" onClick={() => window.print()} disabled={rules.length + glossary.length === 0}
            title="Choose “Save as PDF” as the printer to get a PDF">
            Print or save as PDF
          </button>
        </div>
      </aside>

      <main className="rules-main">
        {page?.kind === 'glossary' ? (
          <Glossary project={project} setGlossary={setGlossary} focusId={page.keywordId}
            onOpenTarget={onOpenTarget} onNewNote={onNewNote} onKeyword={openKeyword} />
        ) : section ? (
          <>
            <div className="rules-header">
              <input className="rules-title" value={section.title} aria-label="Section title"
                onChange={(e) => editSection({ title: e.target.value }, 'title')} />
              <button type="button" onClick={() => moveSection(-1)} disabled={sectionIndex === 0}
                title="Move section up" aria-label="Move section up">↑</button>
              <button type="button" onClick={() => moveSection(1)} disabled={sectionIndex === rules.length - 1}
                title="Move section down" aria-label="Move section down">↓</button>
              <button type="button" onClick={() => onNewNote({ kind: 'rule', id: section.id })}>✎ Note</button>
              <button type="button" className="danger" onClick={deleteSection}>Delete</button>
            </div>
            <div className="rules-tools">
              <IconPicker onInsert={(token) => textBox.current &&
                insertAtCursor(textBox.current, token, (text) => editSection({ text }, 'text'))} />
              <details className="format-help">
                <summary>Formatting help</summary>
                <table>
                  <tbody>
                    <tr><td><code># Heading</code></td><td>a heading (<code>##</code> for a smaller one)</td></tr>
                    <tr><td><code>- point</code></td><td>a bullet point</td></tr>
                    <tr><td><code>1. step</code></td><td>a numbered step</td></tr>
                    <tr><td><code>&gt; text</code></td><td>an example or tip, in a box</td></tr>
                    <tr><td><code>**bold** *italic* __underline__</code></td><td>same as on cards</td></tr>
                    <tr><td><code>{'{Flame}'}</code></td><td>an icon, same as on cards</td></tr>
                  </tbody>
                </table>
                <p className="hint">Keywords from the glossary become links by themselves.</p>
              </details>
            </div>
            <div className="rules-editor">
              <textarea ref={textBox} value={section.text} aria-label="Section text" spellCheck
                placeholder="Write this part of the rules here."
                onChange={(e) => editSection({ text: e.target.value }, 'text')} />
              <div className="rules-preview">
                <RichText text={section.text} glossary={glossary} onKeyword={openKeyword} />
              </div>
            </div>
          </>
        ) : (
          <div className="cards-empty">
            <h2>Your game's rulebook</h2>
            <p className="hint">
              Write your rules here, next to your cards. Pick a section on the left, or open the keyword glossary
              to explain words like “Flying” once and see every card that uses them.
            </p>
          </div>
        )}
      </main>

      <aside className="panel panel-right rules-notes">
        <div className="notes-header">
          <h2>Design notes</h2>
          <button type="button" onClick={() => onNewNote()}>+ Note</button>
        </div>
        <NotesList notes={notes} project={project} onChange={setNote} onOpen={onOpenTarget}
          onAddToRules={section ? addNoteToRules : undefined} filters />
      </aside>

      {/* Only shown when printing (see @media print in App.css). */}
      <div className="rulebook-print">
        <h1>{project.template.name || 'My game'}: rules</h1>
        {rules.map((s) => (
          <section key={s.id}>
            <h2>{s.title}</h2>
            <RichText text={s.text} glossary={glossary} />
          </section>
        ))}
        {glossary.length > 0 && (
          <section>
            <h2>Keywords</h2>
            <dl>
              {[...glossary].sort((a, b) => a.name.localeCompare(b.name)).map((k) => (
                <div key={k.id}>
                  <dt>{k.name}</dt>
                  <dd><RichText text={k.text} inline /></dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </>
  )
}

type GlossaryProps = {
  project: Project
  setGlossary: (update: (g: Keyword[]) => Keyword[], key?: string) => void
  focusId?: string
  onOpenTarget: (target: NoteTarget) => void
  onNewNote: (about?: NoteTarget) => void
  onKeyword: (keyword: Keyword) => void
}

// The keyword glossary: each keyword's reminder text, and which cards use it.
function Glossary({ project, setGlossary, focusId, onOpenTarget, onNewNote, onKeyword }: GlossaryProps) {
  const { template, cards } = project
  const glossary = useMemo(() => project.glossary ?? [], [project.glossary])
  const notes = project.notes ?? []
  const usage = useMemo(() => keywordUsage(template, cards, glossary), [template, cards, glossary])
  const suggestions = useMemo(() => suggestedKeywords(template, cards, glossary), [template, cards, glossary])

  // Scroll to the keyword you came here for, like after clicking a keyword link.
  useEffect(() => {
    if (focusId) document.getElementById(`keyword-${focusId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [focusId])

  const edit = (id: string, patch: Partial<Keyword>, key: string) =>
    setGlossary((list) => list.map((k) => (k.id === id ? { ...k, ...patch } : k)), `${id}:${key}`)

  function add(name = '') {
    const keyword = { id: newId('keyword'), name, text: '' }
    setGlossary((list) => [...list, keyword])
    // Wait for the new row to be on screen, then put the cursor in it.
    requestAnimationFrame(() => {
      const row = document.getElementById(`keyword-${keyword.id}`)
      row?.querySelector<HTMLElement>(name ? 'textarea' : 'input')?.focus()
      row?.scrollIntoView({ block: 'center' })
    })
  }

  return (
    <div className="glossary">
      <div className="rules-header">
        <h2>Keywords</h2>
        <span className="spacer" />
        <button type="button" className="primary" onClick={() => add()}>+ Keyword</button>
      </div>
      <p className="hint">
        Explain each keyword once. Wherever its name shows up in your rules or on a card, it links back here,
        so wording stays the same everywhere.
      </p>

      {glossary.length === 0 && <p className="hint">No keywords yet.</p>}

      {glossary.map((keyword) => {
        const used = usage.get(keyword.id) ?? []
        const openNotes = notesAbout(notes, { kind: 'keyword', id: keyword.id }).filter((n) => !n.done)
        return (
          <div key={keyword.id} id={`keyword-${keyword.id}`}
            className={keyword.id === focusId ? 'keyword-row focused' : 'keyword-row'}>
            <div className="keyword-top">
              <input value={keyword.name} placeholder="Keyword, like Flying" aria-label="Keyword"
                onChange={(e) => edit(keyword.id, { name: e.target.value }, 'name')} />
              <button type="button" onClick={() => onNewNote({ kind: 'keyword', id: keyword.id })}
                title="Write a note about this keyword">
                ✎ Note{openNotes.length > 0 && ` (${openNotes.length})`}
              </button>
              <button type="button" className="danger" aria-label="Delete keyword" title="Delete keyword"
                onClick={() => confirm(`Delete the keyword “${keyword.name}”?`) &&
                  setGlossary((list) => list.filter((k) => k.id !== keyword.id))}>✕</button>
            </div>
            <textarea rows={2} value={keyword.text} placeholder="Reminder text: what it does, in one or two sentences."
              aria-label="Reminder text" onChange={(e) => edit(keyword.id, { text: e.target.value }, 'text')} />
            {keyword.text && (
              <p className="keyword-preview"><RichText text={keyword.text} glossary={glossary} onKeyword={onKeyword} inline /></p>
            )}
            <details className="keyword-usage">
              <summary>Used on {used.length} card{used.length === 1 ? '' : 's'}</summary>
              <div className="button-row">
                {used.map((card) => (
                  <button key={card.id} type="button" className="link-button"
                    onClick={() => onOpenTarget({ kind: 'card', id: card.id })}>
                    {cardTitle(template, card, cards.indexOf(card))}
                  </button>
                ))}
              </div>
            </details>
          </div>
        )
      })}

      {suggestions.length > 0 && (
        <>
          <h3>Maybe keywords?</h3>
          <p className="hint">Words in <strong>bold</strong> on your cards that aren't in the glossary yet.</p>
          <div className="button-row">
            {suggestions.slice(0, 30).map((s) => (
              <button key={s.name} type="button" onClick={() => add(s.name)} title="Add to the glossary">
                + {s.name} <span className="hint">×{s.count}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
