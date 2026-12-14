'use client'

import { useEffect, useRef, useState } from 'react'
import { localePath } from '@/lib/localePath'
import { getTrackContext, track } from '@/lib/analytics'
import styles from './EnquiryForm.module.css'

const L: Record<string, Record<string, string>> = {
  en: { name: 'Your Name *', email: 'Email Address *', phone: 'Phone Number', message: 'Message *', contact: 'Preferred contact:', send: 'Send Enquiry', sending: 'Sending...', success: "✅ Thank you! We'll be in touch shortly.", error: 'Something went wrong. Please try again, or call us on (+351) 282 045 109.', err_captcha: 'We could not confirm you are human. Please wait a moment, then press Send again.', err_content: 'Your message could not be sent because it contains a link or wording our spam filter blocks. Please remove any web addresses and try again, or call or WhatsApp us on (+351) 282 045 109.', err_rate: 'Too many messages from your connection just now. Please try again later, or call us on (+351) 282 045 109.', err_reload: 'This page has been open a long time. Please reload it and send your message again (copy your text first).', err_fast: 'That was very quick. Please check your details, wait a few seconds and press Send again.', err_email: 'Please check your email address and try again.', email_c: '📧 Email', phone_c: '📞 Phone', whatsapp: '💬 WhatsApp', privacy_pre: "We'll use your details to reply to your enquiry — see our ", privacy_link: 'Privacy Policy', privacy_post: '.' },
  pt: { name: 'O Seu Nome *', email: 'Email *', phone: 'Telefone', message: 'Mensagem *', contact: 'Contacto preferido:', send: 'Enviar Mensagem', sending: 'A enviar...', success: '✅ Obrigado! Entraremos em contacto brevemente.', error: 'Algo correu mal. Tente novamente ou ligue para (+351) 282 045 109.', err_captcha: 'Não foi possível confirmar que é uma pessoa. Aguarde um momento e prima Enviar novamente.', err_content: 'A sua mensagem não foi enviada porque contém uma ligação ou texto bloqueado pelo filtro de spam. Remova os endereços web e tente novamente, ou ligue ou envie WhatsApp para (+351) 282 045 109.', err_rate: 'Demasiadas mensagens a partir da sua ligação. Tente mais tarde ou ligue para (+351) 282 045 109.', err_reload: 'Esta página está aberta há muito tempo. Recarregue-a e envie novamente (copie primeiro o seu texto).', err_fast: 'Foi muito rápido. Verifique os dados, aguarde alguns segundos e prima Enviar novamente.', err_email: 'Verifique o seu email e tente novamente.', email_c: '📧 Email', phone_c: '📞 Telefone', whatsapp: '💬 WhatsApp', privacy_pre: 'Utilizaremos os seus dados para responder ao seu pedido — consulte a nossa ', privacy_link: 'Política de Privacidade', privacy_post: '.' },
}

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '0x4AAAAAAE9FccSjbjK7_4PD'

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string
      reset: (id?: string) => void
      remove: (id?: string) => void
    }
  }
}

// The pre-filled message the visitor can edit. English is unchanged.
const PREFILL: Record<string, (title: string) => string> = {
  en: title => `I am interested in the ${title}. Please contact me with more details.`,
  pt: title => `Tenho interesse em ${title}. Por favor contacte-me com mais detalhes.`,
}

interface EnquiryFormProps {
  listingTitle: string
  listingType: 'boat' | 'trailer' | 'general'
  listingId?: string
  locale?: string
  // Overrides the pre-filled message where wrapping a title reads badly
  // (e.g. a general enquiry). Leave out to use the standard sentence.
  defaultMessage?: string
}

export function EnquiryForm({ listingTitle, listingType, listingId, locale = 'en', defaultMessage }: EnquiryFormProps) {
  const l = L[locale] || L.en
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    message: defaultMessage ?? (PREFILL[locale] || PREFILL.en)(listingTitle),
    contact_method: 'email',
  })
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [errKey, setErrKey] = useState('error')
  const [website, setWebsite] = useState('')
  // Signed timestamp issued by the server when the form loads
  const [formToken, setFormToken] = useState('')
  const [token, setToken] = useState('')
  const tsRef = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    function mount() {
      if (cancelled || !tsRef.current || !window.turnstile || widgetId.current) return
      widgetId.current = window.turnstile.render(tsRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        language: locale === 'pt' ? 'pt' : 'en',
        theme: 'dark',
        appearance: 'interaction-only',
        callback: (t: string) => setToken(t),
        'expired-callback': () => setToken(''),
        'error-callback': () => setToken(''),
      })
    }
    if (window.turnstile) {
      mount()
    } else {
      let script = document.getElementById('cf-turnstile-script') as HTMLScriptElement | null
      if (!script) {
        script = document.createElement('script')
        script.id = 'cf-turnstile-script'
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
        script.async = true
        document.head.appendChild(script)
      }
      script.addEventListener('load', mount)
    }
    return () => {
      cancelled = true
      if (widgetId.current && window.turnstile) window.turnstile.remove(widgetId.current)
      widgetId.current = undefined
    }
  }, [locale])

  function loadFormToken() {
    fetch('/api/enquire/token', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(j => { if (j?.t) setFormToken(j.t) })
      .catch(() => {})
  }
  useEffect(loadFormToken, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setStatus('sending')
    try {
      const res = await fetch('/api/enquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, listing_title: listingTitle, listing_type: listingType, listing_id: listingId, fax_ref: website, form_token: formToken, turnstile_token: token, locale }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const map: Record<string, string> = { captcha: 'err_captcha', content: 'err_content', rate: 'err_rate', reload: 'err_reload', too_fast: 'err_fast', email: 'err_email' }
        const e = new Error(map[data?.error] || 'error')
        throw e
      }
      // A lead only when the server says it accepted a genuine enquiry. Dropped
      // spam gets a normal-looking success from the server but delivered:false.
      if (data?.delivered === true) {
        const ctx = getTrackContext()
        track('generate_lead', { form_name: `${listingType}_enquiry`, boat_model: ctx.boat_model, brand: ctx.brand, boat_condition: ctx.boat_condition })
      }
      setStatus('sent')
    } catch (err) {
      const key = (err as Error)?.message || 'error'
      setErrKey(key.startsWith('err_') ? key : 'error')
      if (key === 'err_reload') loadFormToken()
      setStatus('error')
      setToken('')
      if (widgetId.current && window.turnstile) window.turnstile.reset(widgetId.current)
    }
  }

  if (status === 'sent') {
    return (
      <div className={styles.success}>
        <p>{l.success}</p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      {/* Honeypot: invisible, unfocusable, ignored by screen readers and autofill. */}
      <div aria-hidden="true" inert style={{ position: 'absolute', left: '-10000px', top: 'auto', width: 1, height: 1, overflow: 'hidden' }}>
        <input type="text" name="fax_ref" tabIndex={-1} autoComplete="off" data-lpignore="true" data-1p-ignore="true" value={website} onChange={e => setWebsite(e.target.value)} />
      </div>

      <div className={styles.field}>
        <input
          type="text"
          placeholder={l.name}
          required
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
        />
      </div>

      <div className={styles.field}>
        <input
          type="email"
          placeholder={l.email}
          required
          value={form.email}
          onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
        />
      </div>

      <div className={styles.field}>
        <input
          type="tel"
          placeholder={l.phone}
          value={form.phone}
          onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
        />
      </div>

      <div className={styles.field}>
        <textarea
          rows={4}
          placeholder={l.message}
          required
          value={form.message}
          onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
        />
      </div>

      <div className={styles.contactMethod}>
        <p>{l.contact}</p>
        <div className={styles.methodBtns}>
          {['email', 'phone', 'whatsapp'].map(m => (
            <button
              key={m}
              type="button"
              onClick={() => setForm(f => ({ ...f, contact_method: m }))}
              className={`${styles.methodBtn} ${form.contact_method === m ? styles.methodActive : ''}`}
            >
              {m === 'email' ? l.email_c : m === 'phone' ? l.phone_c : l.whatsapp}
            </button>
          ))}
        </div>
      </div>

      <div ref={tsRef} />

      {status === 'error' && (
        <p className={styles.error} role="alert">{l[errKey] || l.error}</p>
      )}

      <button type="submit" className={`btn btn-gold ${styles.submitBtn}`} disabled={status === 'sending' || !token || !formToken}>
        {status === 'sending' ? l.sending : l.send}
      </button>

      <p className={styles.privacyNote}>
        {l.privacy_pre}
        {/* New tab, so nobody loses a half-written message by following it. */}
        <a href={localePath(locale, '/privacy-policy')} target="_blank" rel="noopener noreferrer">
          {l.privacy_link}
        </a>
        {l.privacy_post}
      </p>
    </form>
  )
}
