// Client-side GA4 / Google Ads helpers. Nothing here sends personal data
// (no names, emails, phone numbers) — only boat model, brand and condition.
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || 'G-XJF1FF37Y5'
export const ADS_ID = process.env.NEXT_PUBLIC_ADS_ID || 'AW-995506398'
export const SITE = 'algarveboatsales.com'
export const CONSENT_KEY = 'abs_consent'
// Domains that share one GA4 client_id (cross-domain linking).
export const LINKER_DOMAINS = ['algarveboatsales.com', 'grandboats.pt', 'yamarin.pt']

export type TrackParams = Record<string, string | number | undefined>

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    __absConsent?: boolean
    __absCtx?: TrackParams
  }
}

// Boat details of the page being viewed, attached to every event.
export function setTrackContext(ctx: TrackParams | null) {
  if (typeof window !== 'undefined') window.__absCtx = ctx || undefined
}

export function getTrackContext(): TrackParams {
  return (typeof window !== 'undefined' && window.__absCtx) || {}
}

// Sends an event only when the visitor has accepted analytics cookies.
export function track(name: string, params: TrackParams = {}) {
  if (typeof window === 'undefined' || !GA_ID || !window.__absConsent || !window.gtag) return
  const merged: TrackParams = { site: SITE, ...params }
  for (const k of Object.keys(merged)) if (merged[k] === undefined || merged[k] === '') delete merged[k]
  window.gtag('event', name, merged)
}
