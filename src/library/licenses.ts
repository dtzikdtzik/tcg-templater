// The licences a picture can come with, and what each one lets you do.
// These are summaries to help you keep track, not legal advice: the link on
// each one goes to the official text.

export type LicenseId =
  | 'own'
  | 'cc0'
  | 'public-domain'
  | 'cc-by'
  | 'cc-by-sa'
  | 'cc-by-nd'
  | 'cc-by-nc'
  | 'ofl'
  | 'paid'
  | 'permission'
  | 'unknown'

export type License = {
  id: LicenseId
  label: string
  // A one-line reminder of what it means for you.
  summary: string
  // Must the creator be named in your credits?
  needsCredit: boolean
  // Can it go in a game you sell? 'check' = depends on the exact terms.
  commercial: 'yes' | 'no' | 'check'
  // The official text or definition.
  url?: string
  // Creative Commons licences come in versions (4.0 is current; many older
  // sites use 3.0). For those, this is the short code used in their links.
  ccCode?: string
}

export const LICENSES: License[] = [
  {
    id: 'own', label: 'My own work',
    summary: 'You made it yourself, so you decide.',
    needsCredit: false, commercial: 'yes',
  },
  {
    id: 'cc0', label: 'CC0 (public domain)',
    summary: 'Use it for anything. No credit needed, though it is a nice gesture.',
    needsCredit: false, commercial: 'yes',
    url: 'https://creativecommons.org/publicdomain/zero/1.0/',
  },
  {
    id: 'public-domain', label: 'Public domain (copyright expired)',
    summary: 'Old enough that nobody owns it any more. Check the dates: in the US, published over 95 years ago (before 1931, or 1932 from 2027); in the EU and UK, the artist died over 70 years ago.',
    needsCredit: false, commercial: 'yes',
    url: 'https://creativecommons.org/publicdomain/mark/1.0/',
  },
  {
    id: 'cc-by', label: 'CC BY (credit the creator)',
    summary: 'Use it for anything, even in a game you sell, but credit the creator, link the licence and say if you changed it.',
    needsCredit: true, commercial: 'yes',
    url: 'https://creativecommons.org/licenses/by/4.0/', ccCode: 'by',
  },
  {
    id: 'cc-by-sa', label: 'CC BY-SA (credit + share alike)',
    summary: 'Like CC BY, but anything you adapt from it must be shared under the same licence.',
    needsCredit: true, commercial: 'yes',
    url: 'https://creativecommons.org/licenses/by-sa/4.0/', ccCode: 'by-sa',
  },
  {
    id: 'cc-by-nd', label: 'CC BY-ND (no changes)',
    summary: 'You may share it with credit, but not altered versions. A poor fit for templates you recolour or crop.',
    needsCredit: true, commercial: 'yes',
    url: 'https://creativecommons.org/licenses/by-nd/4.0/', ccCode: 'by-nd',
  },
  {
    id: 'cc-by-nc', label: 'CC BY-NC (non-commercial)',
    summary: 'Credit the creator, and never use it in anything you sell. Includes BY-NC-SA and BY-NC-ND.',
    needsCredit: true, commercial: 'no',
    url: 'https://creativecommons.org/licenses/by-nc/4.0/', ccCode: 'by-nc',
  },
  {
    id: 'ofl', label: 'SIL Open Font License',
    summary: 'For fonts: fine on printed cards you sell. You just may not sell the font file on its own.',
    needsCredit: false, commercial: 'yes',
    url: 'https://openfontlicense.org/',
  },
  {
    id: 'paid', label: 'Bought / royalty-free licence',
    summary: 'Depends on what you bought. Check that it allows printed products for sale, and keep the receipt.',
    needsCredit: false, commercial: 'check',
  },
  {
    id: 'permission', label: 'Permission from the creator',
    summary: 'The artist said yes. Keep their message, and note what exactly they allowed.',
    needsCredit: true, commercial: 'check',
  },
  {
    id: 'unknown', label: 'Not known yet',
    summary: 'No licence stated? Assume you may not use it beyond private tests until you find out.',
    needsCredit: true, commercial: 'no',
  },
]

export const LICENSES_BY_ID = new Map(LICENSES.map((l) => [l.id, l]))

export function licenseOf(id: LicenseId | undefined): License {
  return LICENSES_BY_ID.get(id ?? 'unknown') ?? LICENSES_BY_ID.get('unknown')!
}

export const CC_VERSIONS = ['4.0', '3.0', '2.5', '2.0', '1.0']

// The licence's name and link for a credit line, e.g. "CC BY 3.0" and the
// matching creativecommons.org page.
export function licenseName(id: LicenseId | undefined, version?: string): { name: string; url?: string } {
  const license = licenseOf(id)
  if (!license.ccCode) return { name: license.label, url: license.url }
  const v = version && CC_VERSIONS.includes(version) ? version : '4.0'
  return {
    name: `CC ${license.ccCode.toUpperCase()} ${v}`,
    url: `https://creativecommons.org/licenses/${license.ccCode}/${v}/`,
  }
}
