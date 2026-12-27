import { useEffect, useRef, useState } from 'react'
import { Ref } from '../help/HelpBits'
import { CC_VERSIONS, LICENSES, licenseOf, type LicenseId } from '../library/licenses'
import type { Asset, AssetCredit } from '../library/types'

type Props = {
  asset: Asset
  onSave: (credit: AssetCredit | undefined) => void
  onClose: () => void
}

// The © button's pop-up: who made a picture, where it came from, and its
// licence. Built-in samples can be looked at but not changed.
export function CreditDialog({ asset, onSave, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])

  const [credit, setCredit] = useState<AssetCredit>(asset.credit ?? {})
  const license = licenseOf(credit.license)
  const readOnly = asset.builtIn
  const set = (patch: Partial<AssetCredit>) => setCredit((c) => ({ ...c, ...patch }))

  function save() {
    // Drop empty boxes, so an untouched credit stays "nothing known".
    const clean: AssetCredit = {}
    if (credit.author?.trim()) clean.author = credit.author.trim()
    if (credit.sourceUrl?.trim()) clean.sourceUrl = credit.sourceUrl.trim()
    if (credit.license) clean.license = credit.license
    if (license.ccCode && credit.licenseVersion) clean.licenseVersion = credit.licenseVersion
    if (credit.note?.trim()) clean.note = credit.note.trim()
    onSave(Object.keys(clean).length ? clean : undefined)
    onClose()
  }

  const source = credit.sourceUrl?.trim()
  return (
    <dialog ref={ref} className="new-project-dialog credit-dialog" onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}>
      <div className="shortcuts-header">
        <h2>Credit for “{asset.name}”</h2>
        <button type="button" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <img className="credit-preview" src={asset.src} alt="" />
      <form className="credit-form" onSubmit={(e) => { e.preventDefault(); save() }}>
        <label>
          Made by
          <input value={credit.author ?? ''} disabled={readOnly} placeholder="Artist or site, e.g. Lorc, Kenney"
            onChange={(e) => set({ author: e.target.value })} />
        </label>
        <label>
          Found at (link)
          <input type="url" value={credit.sourceUrl ?? ''} disabled={readOnly}
            placeholder="https://game-icons.net/..." onChange={(e) => set({ sourceUrl: e.target.value })} />
        </label>
        {source && /^https?:\/\//.test(source) && (
          <p className="hint"><Ref href={source}>Open the source page</Ref> to check its terms again.</p>
        )}
        <label>
          Licence
          <select value={credit.license ?? 'unknown'} disabled={readOnly}
            onChange={(e) => set({ license: e.target.value as LicenseId })}>
            {LICENSES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </label>
        {license.ccCode && (
          <label>
            Version
            <select value={credit.licenseVersion ?? '4.0'} disabled={readOnly}
              onChange={(e) => set({ licenseVersion: e.target.value })}>
              {CC_VERSIONS.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </label>
        )}
        <p className={`credit-summary commercial-${license.commercial}`}>
          {license.summary}{' '}
          {license.url && <Ref href={license.url}>Official text</Ref>}
        </p>
        <label>
          Notes
          <input value={credit.note ?? ''} disabled={readOnly} placeholder="e.g. recoloured, cropped, bought May 2026"
            onChange={(e) => set({ note: e.target.value })} />
        </label>
        <div className="import-row import-actions">
          <button type="button" onClick={onClose}>{readOnly ? 'Close' : 'Cancel'}</button>
          {!readOnly && <button type="submit" className="primary">Save</button>}
        </div>
      </form>
      <p className="hint">A summary to help you keep track, not legal advice. The Instructions page "Finding assets, and
        what licences mean" explains more.</p>
    </dialog>
  )
}
