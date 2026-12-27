import { useEffect, useRef, useState } from 'react'
import { HELP_TOPICS } from './topics'

type Props = {
  onClose: () => void
  onShowShortcuts: () => void
}

// Remembers which page you read last, so reopening picks up where you were.
const TOPIC_KEY = 'tcg-templater:help-topic'

// The Instructions pop-up: a list of topics on the left, the chosen page on
// the right. On phones, the list becomes a drop-down above the page.
export function HelpDialog({ onClose, onShowShortcuts }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const pageRef = useRef<HTMLElement>(null)
  const [topicId, setTopicId] = useState(() => {
    try {
      return localStorage.getItem(TOPIC_KEY) ?? HELP_TOPICS[0].id
    } catch {
      return HELP_TOPICS[0].id
    }
  })
  const index = Math.max(0, HELP_TOPICS.findIndex((t) => t.id === topicId))
  const topic = HELP_TOPICS[index]

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  function open(id: string) {
    setTopicId(id)
    try {
      localStorage.setItem(TOPIC_KEY, id)
    } catch {
      // Storage full or blocked: the page still opens, it just isn't remembered.
    }
    pageRef.current?.scrollTo(0, 0)
  }

  // The topics, grouped under their section headings, keeping their order.
  const sections = new Map<string, typeof HELP_TOPICS>()
  for (const t of HELP_TOPICS) sections.set(t.section, [...(sections.get(t.section) ?? []), t])

  const prev = HELP_TOPICS[index - 1]
  const next = HELP_TOPICS[index + 1]

  return (
    <dialog ref={ref} className="help-dialog" onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}>
      <div className="shortcuts-header">
        <h2>Instructions</h2>
        <button type="button" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="help-body">
        <nav className="help-nav" aria-label="Topics">
          {[...sections].map(([section, list]) => (
            <section key={section}>
              <h3>{section}</h3>
              {list.map((t) => (
                <button key={t.id} type="button" aria-current={t.id === topic.id ? 'page' : undefined}
                  onClick={() => open(t.id)}>
                  {t.title}
                </button>
              ))}
            </section>
          ))}
          <button type="button" className="help-shortcuts-link" onClick={onShowShortcuts}>⌨ All keyboard shortcuts</button>
        </nav>
        {/* On phones the list above is hidden and this drop-down takes its place. */}
        <select className="help-select" value={topic.id} onChange={(e) => open(e.target.value)} aria-label="Topic">
          {[...sections].map(([section, list]) => (
            <optgroup key={section} label={section}>
              {list.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </optgroup>
          ))}
        </select>
        <article className="help-page" ref={pageRef}>
          <h2>{topic.title}</h2>
          {topic.body}
          <div className="help-pager">
            {prev ? <button type="button" onClick={() => open(prev.id)}>← {prev.title}</button> : <span />}
            {next && <button type="button" onClick={() => open(next.id)}>{next.title} →</button>}
          </div>
        </article>
      </div>
    </dialog>
  )
}
