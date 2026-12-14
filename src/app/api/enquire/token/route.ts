import { NextResponse } from 'next/server'
import { makeFormToken } from '@/lib/enquiryGuard'

export const dynamic = 'force-dynamic'

// Signed timestamp the enquiry form fetches when it loads. The server refuses
// a submission that arrives sooner than a few seconds after this was issued.
export async function GET() {
  return NextResponse.json({ t: makeFormToken() }, { headers: { 'Cache-Control': 'no-store' } })
}
