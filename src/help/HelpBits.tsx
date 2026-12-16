import type { ReactNode } from 'react'

// Small pieces used on the Instructions pages (see topics.tsx).

// A link that opens in a new tab, so the app stays where it was.
export function Ref({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} target="_blank" rel="noreferrer">{children}</a>
}

// A row of colour samples, for the colour pages.
export function Swatches({ colors, label }: { colors: string[]; label: string }) {
  return (
    <div className="help-swatches" role="img" aria-label={label}>
      {colors.map((c, i) => <span key={i} style={{ background: c }} title={c} />)}
      <em>{label}</em>
    </div>
  )
}
