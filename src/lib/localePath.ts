export function localePath(locale: string, path: string): string {
  // Full web addresses and mailto:/tel: links (e.g. sister-site links added in the
  // CMS) must be left alone; only internal paths get the /pt prefix.
  if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(path)) return path
  return locale === 'pt' ? `/pt${path}` : path
}

export function hreflangAlternates(path: string) {
  const BASE = 'https://www.algarveboatsales.com'
  return {
    'en': `${BASE}${path}`,
    'pt': `${BASE}/pt${path}`,
    'x-default': `${BASE}${path}`,
  }
}

// Privacy & Cookie Policy: the Portuguese page has its own slug, so localePath()
// (which only adds a /pt prefix) cannot build it.
export const PRIVACY_BASE = 'https://www.algarveboatsales.com'
export function privacyPath(locale: string): string {
  return locale === 'pt' ? '/pt/privacidade' : '/privacy'
}
export function privacyCanonical(locale: string): string {
  return `${PRIVACY_BASE}${privacyPath(locale)}`
}
export function privacyAlternates() {
  return { 'en': privacyCanonical('en'), 'pt': privacyCanonical('pt'), 'x-default': privacyCanonical('en') }
}
