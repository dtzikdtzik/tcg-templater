import { useEffect, useMemo, useRef, useState } from 'react'
import { Ref } from '../help/HelpBits'
import { creditLine, creditsText, groupCredits } from '../library/credits'
import { licenseName, licenseOf } from '../library/licenses'
import type { Asset } from '../library/types'

type Props = {
  // The pictures this project uses, and every picture in the library.
  used: Asset[]
  library: Asset[]
  onEdit: (asset: Asset) => void
  // Puts the credits into the rulebook as a "Credits" chapter.
  onAddToRulebook: (text: string) => void
  onClose: () => void
}

// The Credits list: every picture, sorted by what its licence asks of you,
// with a text version to paste into your rulebook.
export function CreditsDialog({ used, library, onEdit, onAddToRulebook, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const [scope, setScope] = useState<'project' | 'library'>('project')
  const [copied, setCopied] = useState(false)
  const assets = scope === 'project' ? used : library
  const groups = useMemo(() => groupCredits(assets), [assets])
  const text = useMemo(() => creditsText(assets), [assets])
  const own = assets.filter((a) => a.credit?.license === 'own').length

  async function copy() {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <dialog ref={ref} className="new-project-dialog credits-dialog" onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}>
      <div className="shortcuts-header">
        <h2>Credits</h2>
        <button type="button" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="credits-scope" role="radiogroup" aria-label="Which pictures">
        <label><input type="radio" checked={scope === 'project'} onChange={() => setScope('project')} /> Used in
          this project</label>
        <label><input type="radio" checked={scope === 'library'} onChange={() => setScope('library')} /> Whole
          library</label>
      </div>
      <p className="hint">
        Click ✎ to fill in who made a picture and its licence. {own > 0 && `${own} picture(s) marked as your own
        work (including the built-in samples) aren't listed.`}
      </p>

      {groups.map((group) => group.assets.length > 0 && (
        <section key={group.id} className={`credits-group credits-${group.id}`}>
          <h3>{group.title} <span className="fold-count">{group.assets.length}</span></h3>
          <ul>
            {group.assets.map((asset) => {
              const license = licenseOf(asset.credit?.license)
              const { name, url } = licenseName(asset.credit?.license, asset.credit?.licenseVersion)
              return (
                <li key={asset.id}>
                  <img src={asset.src} alt="" />
                  <span className="credits-line">
                    {creditLine(asset)}
                    <small className={`commercial-${license.commercial}`}>
                      {' '}{license.id === 'unknown' ? 'Licence not known yet.' : license.summary}
                      {url && <> <Ref href={url}>{name}</Ref></>}
                    </small>
                  </span>
                  <button type="button" title="Edit credit" onClick={() => onEdit(asset)}>✎</button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {groups.every((g) => g.assets.length === 0) && (
        <p className="hint">Nothing to credit: every picture here is your own work.</p>
      )}

      <h3>Text for your rulebook</h3>
      <textarea className="credits-text" readOnly value={text || '(nothing to list yet)'} rows={6} />
      <div className="import-row import-actions">
        <button type="button" onClick={copy} disabled={!text}>{copied ? 'Copied!' : 'Copy'}</button>
        <button type="button" className="primary" disabled={!text}
          onClick={() => { onAddToRulebook(text); onClose() }}
          title="Adds a Credits chapter to the Rules tab, or updates it">Put in rulebook</button>
      </div>
      <p className="hint">Pictures whose licence isn't known yet are left out of the text. This list helps you keep
        track; it isn't legal advice.</p>
    </dialog>
  )
}
