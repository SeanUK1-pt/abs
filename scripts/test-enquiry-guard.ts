// Run: npx tsx scripts/test-enquiry-guard.ts
import assert from 'node:assert/strict'
import { checkContent, checkFormToken, makeFormToken, MIN_FILL_MS } from '../src/lib/enquiryGuard'
import { createEnquiryHandler, type Deps, type CleanEnquiry } from '../src/lib/enquiryHandler'

let pass = 0
const ok = (name: string, fn: () => void | Promise<void>) =>
  Promise.resolve(fn()).then(() => { pass++; console.log('PASS', name) }, e => { console.log('FAIL', name, '\n  ', e.message); process.exitCode = 1 })

function world(opts: { turnstile?: boolean | ((t: string) => boolean) } = {}) {
  let clock = 1_800_000_000_000
  const s = { saved: [] as CleanEnquiry[], quarantined: [] as { reason: string }[], mailed: 0, forwarded: 0, tsCalls: 0 }
  const deps: Deps = {
    now: () => clock,
    verifyTurnstile: async t => { s.tsCalls++; const v = opts.turnstile; return typeof v === 'function' ? v(t) : v ?? true },
    isRepeat: async (email, message) => s.saved.some(x => x.email === email && x.message === message),
    saveEnquiry: async e => { s.saved.push(e) },
    quarantine: async q => { s.quarantined.push({ reason: q.reason }) },
    afterAccept: () => { s.mailed++; s.forwarded++ },
    log: () => {},
  }
  const h = createEnquiryHandler(deps)
  let n = 0
  const send = (over: Record<string, unknown> = {}, ip = '1.2.3.4', ageMs = MIN_FILL_MS + 1000) =>
    h({
      name: 'Maria Santos', email: 'maria@gmail.com', phone: '+351 912 345 678',
      message: 'I am interested in the Quicksilver 675. Please contact me with more details.',
      contact_method: 'email', listing_title: 'Quicksilver 675', listing_type: 'boat', locale: 'en',
      turnstile_token: `tok-${++n}`, form_token: makeFormToken(clock - ageMs), ...over,
    }, { ip })
  return { s, send, tick: (ms: number) => { clock += ms } }
}

;(async () => {
  await ok('normal enquiry is accepted, stored, mailed, delivered:true', async () => {
    const w = world(); const r = await w.send()
    assert.equal(r.status, 200); assert.deepEqual(r.body, { success: true, delivered: true })
    assert.equal(w.s.saved.length, 1); assert.equal(w.s.mailed, 1)
  })
  await ok('TEST / test@example.com enquiry (our own test convention) is accepted', async () => {
    const w = world(); const r = await w.send({ name: 'TEST', email: 'test@example.com', message: 'TEST - tracking check. Please ignore.' })
    assert.deepEqual(r.body, { success: true, delivered: true })
  })
  await ok('honeypot filled: fake success, delivered:false, nothing stored/mailed/Turnstile-called', async () => {
    const w = world(); const r = await w.send({ fax_ref: 'http://x.com' })
    assert.equal(r.status, 200); assert.deepEqual(r.body, { success: true, delivered: false })
    assert.equal(w.s.saved.length + w.s.mailed + w.s.tsCalls + w.s.quarantined.length, 0)
  })
  await ok('legacy honeypot field name also rejected', async () => {
    const w = world(); const r = await w.send({ website: 'x' }); assert.deepEqual(r.body, { success: true, delivered: false })
  })
  await ok('SEO pitch: quarantined, 422 content, not stored, not mailed', async () => {
    const w = world(); const r = await w.send({ message: 'Hello, we can rank your website on the first page of Google with SEO backlinks.' })
    assert.equal(r.status, 422); assert.deepEqual(r.body, { error: 'content' })
    assert.equal(w.s.quarantined.length, 1); assert.equal(w.s.saved.length + w.s.mailed, 0)
  })
  for (const [label, msg] of [
    ['URL', 'See https://example-promo.com/offer for details'],
    ['www', 'visit www.mysite.pt now'],
    ['bare domain', 'check boatsdeals.com please'],
    ['web design', 'We offer web design for your marina'],
    ['guest post', 'Can I send a guest post?'],
    ['promote website', 'We can promote your website'],
    ['marketing services', 'Our marketing services are cheap'],
    ['crypto', 'Invest in crypto today'],
    ['increase traffic', 'We will increase your traffic'],
    ['PT pitch', 'Criação de websites e marketing digital para si'],
  ] as const) {
    await ok(`content filter blocks: ${label}`, async () => { const w = world(); const r = await w.send({ message: msg }); assert.equal(r.status, 422) })
  }
  await ok('junk names/emails are quarantined', async () => {
    for (const over of [{ name: 'x' }, { name: 'aaaaaaa' }, { name: 'xkjhqpzwrt' }, { name: 'jKkLmNoPqRs' }, { name: 'John 123456' }, { email: 'a@mailinator.com' }, { email: 'x12345678901@gmail.com' }]) {
      const w = world(); const r = await w.send(over); assert.equal(r.status, 422, JSON.stringify(over))
    }
  })
  await ok('genuine messages are NOT blocked (email address in text, decimals, PT)', async () => {
    for (const message of ['Please email me at joao.silva@sapo.pt about the 5.5m boat', 'Gostaria de mais informações sobre o barco, preço final?', 'Is the engine 150hp? Can I view it on Saturday at 10.30?']) {
      const w = world(); const r = await w.send({ message }); assert.equal(r.status, 200, message)
    }
  })
  await ok('missing signed timestamp -> reload error', async () => {
    const w = world(); const r = await w.send({ form_token: undefined }); assert.deepEqual(r.body, { error: 'reload' })
  })
  await ok('forged timestamp -> reload error', async () => {
    const w = world(); const r = await w.send({ form_token: '1799999990000.AAAAAAAAAAAAAAAAAAAAAAAAAAA' }); assert.deepEqual(r.body, { error: 'reload' })
  })
  await ok('submitted in under 4 seconds -> too_fast, nothing stored', async () => {
    const w = world(); const r = await w.send({}, '1.2.3.4', 1500); assert.deepEqual(r.body, { error: 'too_fast' }); assert.equal(w.s.saved.length, 0)
  })
  await ok('token verify: valid>4s ok, <4s too_fast, >24h expired', () => {
    const now = 1_800_000_000_000
    assert.equal(checkFormToken(makeFormToken(now - 5000), now), 'ok')
    assert.equal(checkFormToken(makeFormToken(now - 1000), now), 'too_fast')
    assert.equal(checkFormToken(makeFormToken(now - 25 * 3600e3), now), 'expired')
  })
  await ok('Turnstile: missing token rejected', async () => {
    const w = world(); const r = await w.send({ turnstile_token: undefined }); assert.deepEqual(r.body, { error: 'captcha' }); assert.equal(w.s.tsCalls, 0)
  })
  await ok('Turnstile: invalid token rejected (server said no)', async () => {
    const w = world({ turnstile: false }); const r = await w.send(); assert.deepEqual(r.body, { error: 'captcha' }); assert.equal(w.s.saved.length, 0)
  })
  await ok('Turnstile: reused token rejected without a second verify call', async () => {
    const w = world(); await w.send({ turnstile_token: 'same' }); const r = await w.send({ turnstile_token: 'same', message: 'different message text here' }, '9.9.9.9')
    assert.deepEqual(r.body, { error: 'captcha' }); assert.equal(w.s.tsCalls, 1)
  })
  await ok('identical repeat (same email+message): fake success, delivered:false, one stored', async () => {
    const w = world(); await w.send(); const r = await w.send(); assert.deepEqual(r.body, { success: true, delivered: false }); assert.equal(w.s.saved.length, 1); assert.equal(w.s.mailed, 1)
  })
  await ok('rate limit: 4th accepted enquiry from one IP in an hour -> 429; after an hour OK again', async () => {
    const w = world()
    for (let i = 0; i < 3; i++) assert.equal((await w.send({ message: `Enquiry number ${i} about the boat please` })).status, 200)
    const r = await w.send({ message: 'Enquiry number 4 about the boat please' }); assert.equal(r.status, 429); assert.deepEqual(r.body, { error: 'rate' })
    w.tick(61 * 60 * 1000)
    assert.equal((await w.send({ message: 'Enquiry number 5 after an hour passed' })).status, 200)
  })
  await ok('rate limit is per IP', async () => {
    const w = world()
    for (let i = 0; i < 3; i++) await w.send({ message: `Enquiry ${i} from first visitor` }, '1.1.1.1')
    assert.equal((await w.send({ message: 'Different visitor here' }, '2.2.2.2')).status, 200)
  })
  await ok('spam never counts toward the accepted limit (a real visitor after spam still gets in)', async () => {
    const w = world()
    for (let i = 0; i < 5; i++) await w.send({ message: 'SEO backlinks for you' })
    assert.equal((await w.send()).status, 200)
  })
  await ok('save failure is an error, not a lead', async () => {
    const w = world(); const orig = w.s.saved.push.bind(w.s.saved)
    const h = createEnquiryHandler({ now: () => 1_800_000_000_000, verifyTurnstile: async () => true, isRepeat: async () => false, saveEnquiry: async () => { throw new Error('db') }, quarantine: async () => {}, afterAccept: () => { w.s.mailed++ }, log: () => {} })
    const r = await h({ name: 'Maria Santos', email: 'maria@gmail.com', message: 'Hello about the boat please', turnstile_token: 't', form_token: makeFormToken(1_800_000_000_000 - 9000) }, { ip: '3.3.3.3' })
    assert.equal(r.status, 500); assert.equal(w.s.mailed, 0); void orig
  })
  console.log(`\n${pass} passed`)
})()
