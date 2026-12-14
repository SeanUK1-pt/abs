/**
 * Spam defences for the enquiry form. Pure helpers, no I/O, so they can be
 * tested on their own (see scripts/test-enquiry-guard.ts).
 *
 * Layers that live here: signed form timestamp, content filter (links and
 * sales-pitch wording, junk names and emails), sliding-window rate limiter.
 * The order they run in is decided in enquiryHandler.ts.
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto'

// ---------------------------------------------------------------------------
// Signed timestamp, handed to the form when it loads
// ---------------------------------------------------------------------------

export const MIN_FILL_MS = 4000
export const MAX_FORM_AGE_MS = 24 * 60 * 60 * 1000

let fallbackSecret: string | undefined
function secret(): string {
  const s = process.env.PAYLOAD_SECRET
  if (s) return s
  // No configured secret: use a per-process one. Tokens then stop working on a
  // restart (the visitor is told to reload) but are never forgeable.
  return (fallbackSecret ??= randomBytes(32).toString('hex'))
}

function sign(ts: number): string {
  return createHmac('sha256', secret()).update(`enquiry-form-ts:${ts}`).digest('base64url').slice(0, 27)
}

export function makeFormToken(now: number = Date.now()): string {
  return `${now}.${sign(now)}`
}

export type TokenCheck = 'ok' | 'invalid' | 'too_fast' | 'expired'

export function checkFormToken(token: unknown, now: number = Date.now()): TokenCheck {
  if (typeof token !== 'string' || token.length > 80) return 'invalid'
  const m = /^(\d{10,15})\.([A-Za-z0-9_-]{27})$/.exec(token)
  if (!m) return 'invalid'
  const ts = Number(m[1])
  const a = Buffer.from(m[2])
  const b = Buffer.from(sign(ts))
  if (a.length !== b.length || !timingSafeEqual(a, b)) return 'invalid'
  const age = now - ts
  if (age < 0) return 'invalid'
  if (age < MIN_FILL_MS) return 'too_fast'
  if (age > MAX_FORM_AGE_MS) return 'expired'
  return 'ok'
}

// ---------------------------------------------------------------------------
// Content filter
// ---------------------------------------------------------------------------

const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g

const URL_RE = new RegExp(
  [
    'https?:\\/\\/',
    'www\\.',
    '\\bftp:\\/\\/',
    '<a\\s',
    '\\[url',
    // bare domains such as "mysite.com" or "promo.agency/offer"
    '[a-z0-9-]{2,}\\.(?:com|net|org|io|co|info|biz|xyz|online|site|shop|top|club|app|dev|pt|es|uk|de|fr|ru|cn|tk|ml|ga|cf|gq|link|click|store|tech|agency|marketing|digital|seo|website|space|live|pro|vip|cc|ws|me|ly)(?=[/\\s?#),;:!]|$)',
  ].join('|'),
  'i',
)

// Sales-pitch wording. Each is matched as whole words, case-insensitive.
const PITCH_PHRASES: string[] = [
  'seo',
  'backlinks?',
  'link[- ]?building',
  'rank(?:ing)? (?:your|the|my|our) (?:web)?sites?',
  'first page of google',
  'google rank(?:ing)?s?',
  'search engine (?:optimi[sz]ation|ranking)',
  'web ?design(?:er|ers)?',
  'website design',
  'web ?development',
  'website development',
  'guest post(?:s|ing)?',
  'promote (?:your|my|our) (?:web)?sites?',
  'promote (?:your|my|our) (?:business|brand|company)',
  'marketing (?:services?|agency|company|campaigns?|packages?)',
  'digital marketing',
  'social media (?:marketing|management|growth|promotion)',
  'increase (?:your |the )?(?:web)?(?:site )?(?:traffic|visitors|sales|leads)',
  'boost (?:your |the )?(?:traffic|rankings?|sales|visibility|online presence)',
  'more (?:web ?)?traffic',
  'improve (?:your |the )?(?:web)?sites?',
  'online presence',
  'domain authority',
  'lead generation',
  'crypto(?:currency|currencies)?',
  'bitcoin',
  'ethereum',
  'forex',
  'binance',
  'nfts?',
  'casino',
  'viagra',
  'cialis',
  'make money (?:online|fast|from home)',
  'work from home',
  'investment opportunity',
  // Portuguese
  'otimiza[cç][aã]o de (?:motores de busca|sites?)',
  'cria[cç][aã]o de (?:web)?sites?',
  'marketing digital',
  'posicionamento no google',
  'primeira p[aá]gina do google',
  'aumentar (?:o |a )?(?:tr[aá]fego|visitas)',
  'criptomoedas?',
]
const PITCH_RE = new RegExp(`(?<![\\p{L}\\p{N}])(?:${PITCH_PHRASES.join('|')})(?![\\p{L}\\p{N}])`, 'iu')

const DISPOSABLE = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', 'tempmail.com', 'temp-mail.org',
  '10minutemail.com', 'yopmail.com', 'trashmail.com', 'throwawaymail.com', 'getnada.com', 'maildrop.cc',
  'dispostable.com', 'fakeinbox.com', 'mintemail.com', 'mohmal.com', 'emailondeck.com', 'tempinbox.com',
])

export type Verdict = { ok: true } | { ok: false; reason: string }
const bad = (reason: string): Verdict => ({ ok: false, reason })

function letterCount(s: string): number {
  return (s.match(/\p{L}/gu) || []).length
}

export function checkName(name: string): Verdict {
  const n = name.trim()
  if (letterCount(n) < 2) return bad('name: too few letters')
  if (/@|https?:|www\./i.test(n)) return bad('name: contains link or email')
  if (/\d{4,}/.test(n)) return bad('name: long digit run')
  if (/(.)\1{3,}/u.test(n)) return bad('name: repeated characters')
  for (const tok of n.split(/\s+/)) {
    if (letterCount(tok) >= 10 && (tok.match(/\p{Ll}\p{Lu}/gu) || []).length >= 3) return bad('name: random capitalisation')
    if (/^[^aeiouyáéíóúàâêôãõü\d\W_]{8,}$/iu.test(tok)) return bad('name: no vowels')
  }
  if (URL_RE.test(n.replace(EMAIL_RE, ' '))) return bad('name: contains link')
  return { ok: true }
}

export function checkEmail(email: string): Verdict {
  const e = email.trim().toLowerCase()
  const at = e.lastIndexOf('@')
  if (at < 1) return bad('email: malformed')
  const local = e.slice(0, at)
  const domain = e.slice(at + 1)
  if (DISPOSABLE.has(domain)) return bad('email: disposable domain')
  if ((local.match(/\d/g) || []).length >= 8) return bad('email: random digits')
  if (/^[^aeiouy\d._+-]{12,}$/.test(local)) return bad('email: random local part')
  return { ok: true }
}

export function checkMessage(message: string): Verdict {
  const text = message.replace(EMAIL_RE, ' ')
  if (URL_RE.test(text)) return bad('message: contains a link')
  const m = PITCH_RE.exec(text)
  if (m) return bad(`message: sales-pitch wording "${m[0].toLowerCase()}"`)
  return { ok: true }
}

export function checkContent(f: { name: string; email: string; phone?: string; message: string }): Verdict {
  const n = checkName(f.name)
  if (!n.ok) return n
  const e = checkEmail(f.email)
  if (!e.ok) return e
  if (f.phone && URL_RE.test(f.phone.replace(EMAIL_RE, ' '))) return bad('phone: contains link')
  return checkMessage(f.message)
}

// ---------------------------------------------------------------------------
// Sliding-window limiter and a small expiring set
// ---------------------------------------------------------------------------

export function makeLimiter(windowMs: number, max: number, now: () => number = Date.now) {
  const hits = new Map<string, number[]>()
  const recent = (key: string, t: number) => (hits.get(key) || []).filter(x => t - x < windowMs)
  return {
    /** True if one more hit would exceed the limit. Does not record. */
    full(key: string): boolean {
      return recent(key, now()).length >= max
    },
    /** Records a hit. */
    add(key: string): void {
      const t = now()
      const r = recent(key, t)
      r.push(t)
      hits.set(key, r)
      if (hits.size > 5000) for (const [k, v] of hits) if (v.every(x => t - x >= windowMs)) hits.delete(k)
    },
  }
}

export function makeSeenSet(ttlMs: number, now: () => number = Date.now) {
  const seen = new Map<string, number>()
  return {
    has(key: string): boolean {
      const t = seen.get(key)
      if (t === undefined) return false
      if (now() - t >= ttlMs) {
        seen.delete(key)
        return false
      }
      return true
    },
    add(key: string): void {
      const t = now()
      seen.set(key, t)
      if (seen.size > 5000) for (const [k, v] of seen) if (t - v >= ttlMs) seen.delete(k)
    },
  }
}

export const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex')

export function messageKey(email: string, message: string): string {
  return sha256(`${email.trim().toLowerCase()}|${message.toLowerCase().replace(/\s+/g, ' ').trim()}`)
}

export function hashIp(ip: string): string {
  return createHmac('sha256', secret()).update(`ip:${ip}`).digest('hex').slice(0, 16)
}
