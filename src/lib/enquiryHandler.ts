/**
 * Decision flow for POST /api/enquire. All I/O is injected (Deps) so every
 * outcome can be tested without a database, Turnstile or SMTP.
 *
 * Response contract:
 *   200 {success:true, delivered:true}   genuine enquiry, stored and passed on
 *   200 {success:true, delivered:false}  silently dropped (honeypot, repeat). Looks like success
 *                                        to a bot; the page must NOT count it as a lead
 *   4xx {error:<code>}                   shown to the visitor with how to retry or phone us
 *
 * Order, cheapest and most certain first:
 *   shape -> honeypot -> signed timestamp -> attempt limit -> Turnstile (server-side,
 *   fails closed) -> content filter (quarantine) -> accepted limit -> repeat -> store.
 */
import {
  checkContent,
  checkFormToken,
  hashIp,
  makeLimiter,
  makeSeenSet,
  messageKey,
  sha256,
} from './enquiryGuard'

export interface EnquiryBody {
  name?: unknown
  email?: unknown
  phone?: unknown
  message?: unknown
  contact_method?: unknown
  listing_title?: unknown
  listing_type?: unknown
  listing_id?: unknown
  locale?: unknown
  turnstile_token?: unknown
  form_token?: unknown
  /** honeypot (current and legacy field names) */
  fax_ref?: unknown
  website?: unknown
}

export interface CleanEnquiry {
  name: string
  email: string
  phone: string
  message: string
  contact_method: string
  listing_title: string
  listing_type: string
  listing_id: string
  locale: string
}

export interface QuarantineRecord extends CleanEnquiry {
  reason: string
  ip_hash: string
  user_agent: string
  source_url: string
}

export interface Deps {
  now: () => number
  verifyTurnstile: (token: string, ip: string) => Promise<boolean>
  isRepeat: (email: string, message: string) => Promise<boolean>
  saveEnquiry: (e: CleanEnquiry) => Promise<void>
  quarantine: (q: QuarantineRecord) => Promise<void>
  /** Forward to the lead tracker and email the sales inbox. Fire and forget. */
  afterAccept: (e: CleanEnquiry, meta: { sourceUrl?: string }) => void
  log: (msg: string) => void
}

export interface Meta {
  ip: string
  userAgent?: string
  referer?: string
}

export interface Result {
  status: number
  body: { success: true; delivered: boolean } | { error: string }
}

const HOUR = 60 * 60 * 1000
export const ATTEMPTS_PER_HOUR = 12
export const ACCEPTED_PER_HOUR = 3

const fail = (status: number, error: string): Result => ({ status, body: { error } })
const silent = (): Result => ({ status: 200, body: { success: true, delivered: false } })
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function createEnquiryHandler(deps: Deps) {
  const attempts = makeLimiter(HOUR, ATTEMPTS_PER_HOUR, deps.now)
  const accepted = makeLimiter(HOUR, ACCEPTED_PER_HOUR, deps.now)
  const tokensUsed = makeSeenSet(15 * 60 * 1000, deps.now)
  const recent = makeSeenSet(24 * HOUR, deps.now)

  return async function handle(body: EnquiryBody, meta: Meta): Promise<Result> {
    // 1. Shape and size
    if (typeof body.name !== 'string' || typeof body.email !== 'string' || typeof body.message !== 'string' || !body.name.trim() || !body.email.trim() || !body.message.trim()) {
      return fail(400, 'invalid')
    }
    if (body.name.length > 100 || body.email.length > 200 || body.message.length > 3000 || String(body.phone || '').length > 40) {
      return fail(400, 'invalid')
    }
    const email = body.email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, 'email')

    // 2. Honeypot: any value means a bot. Look like success, count nothing.
    if ((typeof body.fax_ref === 'string' && body.fax_ref) || (typeof body.website === 'string' && body.website)) {
      deps.log('enquiry dropped: honeypot')
      return silent()
    }

    // 3. Signed timestamp from the page load
    const t = checkFormToken(body.form_token, deps.now())
    if (t === 'invalid' || t === 'expired') return fail(400, 'reload')
    if (t === 'too_fast') return fail(400, 'too_fast')

    // 4. Attempt limit, before spending a Turnstile call
    if (attempts.full(meta.ip)) return fail(429, 'rate')
    attempts.add(meta.ip)

    // 5. Turnstile, server-side. Missing, invalid or reused token is rejected.
    const token = typeof body.turnstile_token === 'string' ? body.turnstile_token : ''
    if (!token || token.length > 4096) return fail(400, 'captcha')
    const tokenKey = sha256(token)
    if (tokensUsed.has(tokenKey)) return fail(400, 'captcha')
    tokensUsed.add(tokenKey)
    if (!(await deps.verifyTurnstile(token, meta.ip))) return fail(400, 'captcha')

    const clean: CleanEnquiry = {
      name: body.name.trim(),
      email,
      phone: str(body.phone, 40),
      message: body.message.trim(),
      contact_method: ['email', 'phone', 'whatsapp'].includes(String(body.contact_method)) ? String(body.contact_method) : 'email',
      listing_title: str(body.listing_title, 300),
      listing_type: ['boat', 'trailer', 'general'].includes(String(body.listing_type)) ? String(body.listing_type) : 'general',
      listing_id: str(body.listing_id, 100),
      locale: body.locale === 'pt' ? 'pt' : 'en',
    }

    // 6. Content filter. Quarantined, not emailed, not counted. The visitor is told.
    const verdict = checkContent(clean)
    if (!verdict.ok) {
      deps.log(`enquiry quarantined: ${verdict.reason}`)
      try {
        await deps.quarantine({
          ...clean,
          reason: verdict.reason,
          ip_hash: hashIp(meta.ip),
          user_agent: (meta.userAgent || '').slice(0, 200),
          source_url: (meta.referer || '').slice(0, 500),
        })
      } catch (e) {
        deps.log(`quarantine save failed: ${(e as Error)?.name || 'error'}`)
      }
      return fail(422, 'content')
    }

    // 7. Accepted-enquiry limit per IP
    if (accepted.full(meta.ip)) return fail(429, 'rate')

    // 8. Identical repeat (same email and message): drop quietly, no second lead
    const key = messageKey(clean.email, clean.message)
    if (recent.has(key) || (await deps.isRepeat(clean.email, clean.message))) {
      deps.log('enquiry dropped: repeat')
      return silent()
    }
    recent.add(key)

    // 9. Genuine: store, then notify. A failed save is an error, not a lead.
    try {
      await deps.saveEnquiry(clean)
    } catch (e) {
      deps.log(`enquiry save failed: ${(e as Error)?.name || 'error'}`)
      return fail(500, 'server')
    }
    accepted.add(meta.ip)
    deps.afterAccept(clean, { sourceUrl: meta.referer })
    return { status: 200, body: { success: true, delivered: true } }
  }
}
