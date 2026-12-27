import { licenseName, licenseOf } from './licenses'
import type { Asset } from './types'

// Builds the Credits list from the pictures' credit details.

export type CreditGroup = {
  id: 'credit' | 'check' | 'free'
  title: string
  assets: Asset[]
}

// Sorts pictures into: must be credited, worth checking before you sell,
// and fine as they are. "My own work" is left out entirely.
export function groupCredits(assets: Asset[]): CreditGroup[] {
  const credit: Asset[] = []
  const check: Asset[] = []
  const free: Asset[] = []
  for (const asset of [...assets].sort((a, b) => a.name.localeCompare(b.name))) {
    const license = licenseOf(asset.credit?.license)
    if (license.id === 'own') continue
    if (license.commercial !== 'yes') check.push(asset)
    else if (license.needsCredit) credit.push(asset)
    else free.push(asset)
  }
  return [
    { id: 'check', title: 'Check before you sell or share', assets: check },
    { id: 'credit', title: 'Must be credited', assets: credit },
    { id: 'free', title: 'No credit needed', assets: free },
  ]
}

// One credit line in the usual "title, author, source, licence" form, e.g.
// "Sun" by Lorc, from https://game-icons.net, CC BY 3.0 (https://...), recoloured.
export function creditLine(asset: Asset): string {
  const c = asset.credit ?? {}
  const parts = [`“${asset.name}”${c.author ? ` by ${c.author}` : ''}`]
  if (c.sourceUrl) parts.push(`from ${c.sourceUrl}`)
  const { name, url } = licenseName(c.license, c.licenseVersion)
  parts.push(url ? `${name} (${url})` : name)
  if (c.note) parts.push(c.note)
  return parts.join(', ')
}

// The credits as plain text, ready to paste into a rulebook or a website.
// Pictures with an unknown licence aren't listed: find out first.
export function creditsText(assets: Asset[]): string {
  const listed = groupCredits(assets)
    .flatMap((g) => g.assets)
    .filter((a) => licenseOf(a.credit?.license).id !== 'unknown')
  if (listed.length === 0) return ''
  return listed.map((a) => `- ${creditLine(a)}`).join('\n')
}
