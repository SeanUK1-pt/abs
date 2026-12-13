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
