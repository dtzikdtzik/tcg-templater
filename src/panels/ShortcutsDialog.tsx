import { useEffect, useRef } from 'react'
import { formatKeys, type Shortcut } from '../shortcuts'

type Props = {
  shortcuts: Shortcut[]
  onClose: () => void
}

// The list of keyboard shortcuts, opened with the "Shortcuts" button or "?".
// It's built from the same list that runs the shortcuts, so it's always right.
export function ShortcutsDialog({ shortcuts, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)

  // <dialog> is a pop-up built into the browser. showModal() greys out the
  // page behind it, and pressing Esc closes it for us.
  useEffect(() => {
    ref.current?.showModal()
  }, [])

  // Group the shortcuts under their headings, keeping their order.
  const groups = new Map<string, Shortcut[]>()
  for (const s of shortcuts) groups.set(s.group, [...(groups.get(s.group) ?? []), s])

  return (
    <dialog ref={ref} className="shortcuts-dialog" onClose={onClose}
      // A click on the grey backdrop lands on the <dialog> itself.
      onClick={(e) => e.target === ref.current && onClose()}>
      <div className="shortcuts-header">
        <h2>Keyboard shortcuts</h2>
        <button type="button" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="shortcuts-groups">
        {[...groups].map(([group, list]) => (
          <section key={group}>
            <h3>{group}</h3>
            <table>
              <tbody>
                {list.map((s) => (
                  <tr key={s.label}>
                    <td>{s.label}</td>
                    <td className="shortcut-keys">
                      {s.keys.map((k, i) => (
                        <span key={k}>
                          {i > 0 && ' or '}
                          <kbd>{formatKeys(k)}</kbd>
                        </span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
      <p className="hint">Shortcuts pause while you type in a text box. Press Esc to leave the box first.</p>
    </dialog>
  )
}
