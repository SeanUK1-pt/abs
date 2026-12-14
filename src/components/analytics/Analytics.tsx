'use client'

import { useEffect, useState } from 'react'
import { CONSENT_KEY, GA_ID, LINKER_DOMAINS, getTrackContext, track } from '@/lib/analytics'
import { privacyPath } from '@/lib/localePath'
import styles from './Analytics.module.css'

const TEXT: Record<string, { msg: string; link: string; accept: string; reject: string }> = {
  en: { msg: 'We use cookies to measure how visitors use our site and to improve our advertising.', link: 'Privacy & Cookie Policy', accept: 'Accept', reject: 'Decline' },
  pt: { msg: 'Utilizamos cookies para medir a utilização do site e melhorar a nossa publicidade.', link: 'Política de Privacidade e Cookies', accept: 'Aceitar', reject: 'Recusar' },
}

function setup() {
  if (window.gtag) return
  window.dataLayer = window.dataLayer || []
  window.gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments)
  }
  // Consent Mode v2: everything denied until the visitor accepts.
  window.gtag('consent', 'default', { ad_storage: 'denied', analytics_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', wait_for_update: 500 })
  window.gtag('set', 'linker', { domains: LINKER_DOMAINS })
}

// Withdraw: tell Google consent is denied again and remove the Analytics cookies
// (_ga, _ga_*, _gid, _gat*) that were set on this domain.
function revoke() {
  if (window.gtag) window.gtag('consent', 'update', { ad_storage: 'denied', analytics_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
  const host = location.hostname
  const domains = ['', host, `.${host}`, `.${host.replace(/^www\./, '')}`]
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0].trim()
    if (!/^(_ga|_gid|_gat|_gcl)/.test(name)) continue
    for (const d of domains) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ''}`
  }
}

function grant() {
  setup()
  window.gtag!('consent', 'update', { ad_storage: 'granted', analytics_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' })
  if (window.__absConsent) return
  window.__absConsent = true
  // The tag is only loaded after consent.
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`
  document.head.appendChild(s)
  window.gtag!('js', new Date())
  window.gtag!('config', GA_ID)
  window.dispatchEvent(new Event('abs-consent-granted'))
}

export function Analytics({ locale = 'en' }: { locale?: string }) {
  const [ask, setAsk] = useState(false)
  const t = TEXT[locale] || TEXT.en

  useEffect(() => {
    if (!GA_ID) return
    setup()
    let saved: string | null = null
    try { saved = localStorage.getItem(CONSENT_KEY) } catch {}
    if (saved === 'granted') grant()
    else if (!saved) setAsk(true)

    // Contact clicks: WhatsApp, phone, email.
    function onClick(e: MouseEvent) {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a) return
      const href = a.getAttribute('href') || ''
      const ctx = getTrackContext()
      const params = { boat_model: ctx.boat_model, brand: ctx.brand }
      if (/^https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\b/i.test(href) || /whatsapp:/i.test(href)) track('whatsapp_click', params)
      else if (/^tel:/i.test(href)) track('phone_click', params)
      else if (/^mailto:/i.test(href)) track('email_click', params)
    }
    document.addEventListener('click', onClick, true)
    // Footer "Cookie settings" reopens the banner so the choice can be changed.
    const reopen = () => setAsk(true)
    window.addEventListener('abs-open-consent', reopen)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('abs-open-consent', reopen)
    }
  }, [])

  if (!GA_ID || !ask) return null

  function choose(granted: boolean) {
    try { localStorage.setItem(CONSENT_KEY, granted ? 'granted' : 'denied') } catch {}
    if (granted) grant()
    else revoke()
    setAsk(false)
  }

  return (
    <div className={styles.banner} role="dialog" aria-label="Cookies">
      <p>
        {t.msg}{' '}
        <a href={privacyPath(locale)}>{t.link}</a>
      </p>
      <div className={styles.actions}>
        <button type="button" onClick={() => choose(false)} className={styles.reject}>{t.reject}</button>
        <button type="button" onClick={() => choose(true)} className={styles.accept}>{t.accept}</button>
      </div>
    </div>
  )
}
