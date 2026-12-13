import { useEffect, useMemo, useRef } from 'react'
import { CardCanvas } from '../editor/CardCanvas'
import { applyCard } from '../project/cards'
import { SAMPLE_PROJECTS, type SampleProject } from '../project/samples'

type Props = {
  onPick: (sample: SampleProject) => void
  onClose: () => void
}

// The "New" button's pop-up: start from a blank card, or from one of the
// sample projects in project/samples.ts, each shown with its first card.
export function NewProjectDialog({ onPick, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])

  // Build each sample once, just for its preview picture.
  const previews = useMemo(() => SAMPLE_PROJECTS.map((sample) => {
    const { template, cards } = sample.create()
    return cards[0] ? applyCard(template, cards[0]) : template
  }), [])

  return (
    <dialog ref={ref} className="new-project-dialog" onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}>
      <div className="shortcuts-header">
        <h2>Start a new project</h2>
        <button type="button" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <p className="hint">This replaces the template and cards you have open. You can undo it with Ctrl+Z.</p>
      <ul className="sample-grid">
        {SAMPLE_PROJECTS.map((sample, i) => (
          <li key={sample.name}>
            <button type="button" className="sample-tile" onClick={() => onPick(sample)}>
              <span className="sample-preview">
                <CardCanvas template={previews[i]} pixelsPerMm={1.7} readOnly />
              </span>
              <strong>{sample.name}</strong>
              <span className="hint">{sample.description}</span>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  )
}
