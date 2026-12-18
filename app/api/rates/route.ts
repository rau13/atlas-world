import { NextResponse } from 'next/server'
import { FALLBACK_RATES, RatesMap } from '../../../lib/finance'

let cached: { data: RatesMap; expires: number } | null = null

export async function GET() {
  const now = Date.now()
  if (cached && cached.expires > now) {
    return NextResponse.json(cached.data, {
      headers: { 'Cache-Control': 'public, max-age=3600' },
    })
  }

  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: AbortSignal.timeout(4500),
      next: { revalidate: 21600 },
    })
    if (!res.ok) throw new Error(String(res.status))
    const json = (await res.json()) as {
      rates?: Record<string, number>
      time_last_update_utc?: string
    }
    const r = json.rates
    if (!r || !r.KZT || !r.EUR || !r.RUB) throw new Error('incomplete')

    const data: RatesMap = {
      USD: 1,
      KZT: Number(r.KZT.toFixed(2)),
      EUR: Number(r.EUR.toFixed(4)),
      RUB: Number(r.RUB.toFixed(2)),
      live: true,
      updatedAt: json.time_last_update_utc || new Date().toISOString(),
    }
    cached = { data, expires: now + 6 * 3600 * 1000 }
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, max-age=3600' },
    })
  } catch {
    return NextResponse.json(FALLBACK_RATES, {
      headers: { 'Cache-Control': 'public, max-age=300' },
    })
  }
}
