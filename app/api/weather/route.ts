import { NextRequest, NextResponse } from 'next/server'

interface WeatherSnapshot {
  temp: number
  feelsLike: number
  windKmh: number
  code: number
  isDay: boolean
  live: boolean
}

const weatherCache = new Map<string, { data: WeatherSnapshot; expires: number }>()

export async function GET(req: NextRequest) {
  const lat = Number(req.nextUrl.searchParams.get('lat'))
  const lng = Number(req.nextUrl.searchParams.get('lng'))

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: 'invalid_coords' }, { status: 400 })
  }

  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`
  const now = Date.now()
  const hit = weatherCache.get(key)
  if (hit && hit.expires > now) {
    return NextResponse.json(hit.data, {
      headers: { 'Cache-Control': 'public, max-age=600' },
    })
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&timezone=auto`
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) })
    if (!res.ok) throw new Error(String(res.status))
    const json = (await res.json()) as {
      current?: {
        temperature_2m: number
        apparent_temperature: number
        weather_code: number
        wind_speed_10m: number
        is_day: number
      }
    }
    if (!json.current) throw new Error('missing_current')

    const data: WeatherSnapshot = {
      temp: Math.round(json.current.temperature_2m),
      feelsLike: Math.round(json.current.apparent_temperature),
      windKmh: Math.round(json.current.wind_speed_10m),
      code: json.current.weather_code,
      isDay: json.current.is_day === 1,
      live: true,
    }
    if (weatherCache.size > 200) weatherCache.clear()
    weatherCache.set(key, { data, expires: now + 15 * 60 * 1000 })

    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, max-age=600' },
    })
  } catch {
    return NextResponse.json(
      { temp: 0, feelsLike: 0, windKmh: 0, code: 0, isDay: true, live: false },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
