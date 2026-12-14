import { NextRequest, NextResponse } from 'next/server'
import { getPayload } from 'payload'
import config from '@payload-config'
import { forwardEnquiryToAbg } from '@/lib/abgLeads'
import { createEnquiryHandler, type CleanEnquiry, type QuarantineRecord } from '@/lib/enquiryHandler'
import { makeLimiter } from '@/lib/enquiryGuard'

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Server-side Turnstile check. Fails CLOSED: with no secret configured in
// production the form refuses everything instead of letting it all through.
async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      console.error('TURNSTILE_SECRET_KEY is not set — rejecting enquiry')
      return false
    }
    console.warn('TURNSTILE_SECRET_KEY not set — skipping CAPTCHA verification (development only)')
    return true
  }
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token, ...(ip !== 'unknown' ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(8000),
    })
    const data = await res.json()
    return data.success === true
  } catch (e) {
    console.error('Turnstile verify failed:', (e as Error)?.name || 'error')
    return false
  }
}

async function sendNotification(e: CleanEnquiry) {
  if (!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.CONTACT_EMAIL)) return
  try {
    const nodemailer = await import('nodemailer')
    const transporter = nodemailer.default.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
    await transporter.sendMail({
      from: `Sales Website <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      replyTo: `${e.name.replace(/[\r\n<>"]/g, '')} <${e.email}>`,
      to: process.env.CONTACT_EMAIL,
      subject: `New Enquiry: ${(e.listing_title || 'General').replace(/[\r\n]/g, ' ')}`,
      html: `
        <h2>New Boat Enquiry</h2>
        <p><strong>Listing:</strong> ${esc(e.listing_title || 'General')}</p>
        <p><strong>Name:</strong> ${esc(e.name)}</p>
        <p><strong>Email:</strong> ${esc(e.email)}</p>
        <p><strong>Phone:</strong> ${esc(e.phone || 'Not provided')}</p>
        <p><strong>Preferred Contact:</strong> ${esc(e.contact_method || 'email')}</p>
        <hr/>
        <p><strong>Message:</strong></p>
        <p>${esc(e.message).replace(/\n/g, '<br/>')}</p>
      `,
    })
  } catch (emailErr) {
    console.error('Email send failed:', emailErr)
    // Don't fail the request if email fails
  }
}

// Heads-up to the sales inbox when the spam filter holds a message. Short, with
// the message defanged (no live links). Capped per hour so a flood of spam can't
// flood the inbox; everything is still saved in the admin either way.
const alertLimiter = makeLimiter(60 * 60 * 1000, 10)
const defang = (s: string) => s.replace(/https?:\/\//gi, 'hxxp://').replace(/\./g, '[.]')

async function sendQuarantineAlert(q: QuarantineRecord) {
  if (!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.CONTACT_EMAIL)) return
  if (alertLimiter.full('all')) return
  alertLimiter.add('all')
  try {
    const nodemailer = await import('nodemailer')
    const transporter = nodemailer.default.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
    const snippet = q.message.length > 250 ? `${q.message.slice(0, 250)}…` : q.message
    await transporter.sendMail({
      from: `Sales Website <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to: process.env.CONTACT_EMAIL,
      subject: `[Held by spam filter] ${q.name.replace(/[\r\n]/g, ' ').slice(0, 60)}`,
      html: `
        <p>The spam filter held this enquiry. It was <strong>not</strong> counted as a lead and not sent to the lead tracker. If it is genuine, contact the sender directly.</p>
        <p><strong>Why held:</strong> ${esc(q.reason)}</p>
        <p><strong>Name:</strong> ${esc(q.name)}<br/>
        <strong>Email:</strong> ${esc(defang(q.email))}<br/>
        <strong>Phone:</strong> ${esc(q.phone || 'Not provided')}<br/>
        <strong>Listing:</strong> ${esc(q.listing_title || 'General')}</p>
        <p><strong>Message (links disabled):</strong><br/>${esc(defang(snippet)).replace(/\n/g, '<br/>')}</p>
        <p>Full text: admin → Quarantined Enquiries.</p>
      `,
    })
  } catch (err) {
    console.error('Quarantine alert failed:', (err as Error)?.name || 'error')
  }
}

const handle = createEnquiryHandler({
  now: Date.now,
  verifyTurnstile,
  log: msg => console.warn(`[enquire] ${msg}`),
  isRepeat: async (email, message) => {
    const payload = await getPayload({ config })
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const r = await payload.find({
      collection: 'enquiries',
      limit: 1,
      depth: 0,
      pagination: false,
      where: { and: [{ email: { equals: email } }, { message: { equals: message } }, { createdAt: { greater_than: since } }] },
    })
    return r.docs.length > 0
  },
  saveEnquiry: async e => {
    const payload = await getPayload({ config })
    await payload.create({
      collection: 'enquiries',
      data: {
        name: e.name,
        email: e.email,
        phone: e.phone,
        message: e.message,
        contact_method: e.contact_method as 'email' | 'phone' | 'whatsapp',
        listing_title: e.listing_title,
        listing_type: e.listing_type as 'boat' | 'trailer' | 'general',
        listing_id: e.listing_id,
      },
    })
  },
  quarantine: async q => {
    const payload = await getPayload({ config })
    await payload.create({ collection: 'quarantined-enquiries', data: q })
    void sendQuarantineAlert(q)
  },
  afterAccept: (e, meta) => {
    // Only reached for genuinely accepted enquiries. Not awaited, so the
    // visitor never waits on it and it can never change the response.
    void forwardEnquiryToAbg({
      name: e.name,
      email: e.email,
      phone: e.phone,
      message: e.message,
      listingTitle: e.listing_title,
      listingType: e.listing_type,
      listingId: e.listing_id,
      contactMethod: e.contact_method,
      locale: e.locale,
      sourceUrl: meta.sourceUrl,
    }).catch(err => console.error('ABG lead tracker: unexpected error:', (err as Error)?.name || 'error'))
    void sendNotification(e)
  },
})

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    // nginx overwrites X-Real-IP with the real client address. Never trust the
    // first X-Forwarded-For entry: the client can put anything there.
    const xff = (req.headers.get('x-forwarded-for') || '').split(',').map(s => s.trim()).filter(Boolean)
    const ip = req.headers.get('x-real-ip') || xff[xff.length - 1] || 'unknown'
    const r = await handle(body ?? {}, {
      ip,
      userAgent: req.headers.get('user-agent') ?? undefined,
      referer: req.headers.get('referer') ?? undefined,
    })
    return NextResponse.json(r.body, { status: r.status })
  } catch (err) {
    console.error('Enquiry error:', (err as Error)?.name || 'error')
    return NextResponse.json({ error: 'server' }, { status: 500 })
  }
}
