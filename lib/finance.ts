import { City } from '../data/cities'

export type CurrencyCode = 'USD' | 'KZT' | 'EUR' | 'RUB'
export type LifestyleMode = 'lean' | 'balanced' | 'comfort'
export type Tier = 'abundant' | 'comfortable' | 'tight' | 'deficit'

export interface RatesMap {
  USD: number
  KZT: number
  EUR: number
  RUB: number
  live: boolean
  updatedAt: string
}

export const FALLBACK_RATES: RatesMap = {
  USD: 1,
  KZT: 505,
  EUR: 0.92,
  RUB: 92,
  live: false,
  updatedAt: 'baseline',
}

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string; step: number; min: number; max: number; presets: number[] }> = {
  KZT: { symbol: '₸', label: 'KZT', step: 50000, min: 250000, max: 6000000, presets: [500000, 1000000, 1500000, 2500000, 4000000] },
  USD: { symbol: '$', label: 'USD', step: 100, min: 500, max: 12000, presets: [1000, 2000, 3000, 5000, 8000] },
  EUR: { symbol: '€', label: 'EUR', step: 100, min: 500, max: 11000, presets: [1000, 2000, 3000, 4500, 7500] },
  RUB: { symbol: '₽', label: 'RUB', step: 10000, min: 50000, max: 1100000, presets: [100000, 200000, 300000, 500000, 800000] },
}

export interface CityEvaluation {
  city: City
  rentUsd: number
  foodUsd: number
  transportUsd: number
  utilitiesUsd: number
  leisureUsd: number
  totalUsd: number
  surplusUsd: number
  surplusRatio: number
  tier: Tier
}

export type StayLength = 'long' | 'short'

export function evaluateCity(
  city: City,
  incomeUsd: number,
  mode: LifestyleMode,
  stay: StayLength = 'long'
): CityEvaluation {
  const baseRent =
    mode === 'lean'
      ? city.rentOuter
      : mode === 'balanced'
        ? city.rentCenter
        : Math.round(city.rentCenter * 1.32)
  const rentUsd = stay === 'short' ? Math.round(baseRent * 1.48) : baseRent
  const foodUsd =
    mode === 'lean'
      ? Math.round(city.food * 0.85)
      : mode === 'balanced'
        ? city.food
        : Math.round(city.food * 1.4)
  const transportUsd =
    mode === 'lean'
      ? Math.round(city.transport * 0.85)
      : mode === 'balanced'
        ? city.transport
        : Math.round(city.transport * 1.45)
  const utilitiesUsd = stay === 'short' ? Math.round(city.utilities * 0.35) : city.utilities
  const leisureUsd =
    mode === 'lean'
      ? Math.round(city.leisure * 0.55)
      : mode === 'balanced'
        ? city.leisure
        : Math.round(city.leisure * 1.75)

  const totalUsd = rentUsd + foodUsd + transportUsd + utilitiesUsd + leisureUsd
  const surplusUsd = incomeUsd - totalUsd
  const surplusRatio = incomeUsd > 0 ? surplusUsd / incomeUsd : -1

  let tier: Tier
  if (surplusUsd < 0) tier = 'deficit'
  else if (surplusRatio < 0.12) tier = 'tight'
  else if (surplusRatio < 0.35) tier = 'comfortable'
  else tier = 'abundant'

  return {
    city,
    rentUsd,
    foodUsd,
    transportUsd,
    utilitiesUsd,
    leisureUsd,
    totalUsd,
    surplusUsd,
    surplusRatio,
    tier,
  }
}

export type AppMode = 'living' | 'tourism'
export type TripDays = 4 | 7 | 14

export const TRIP_CURRENCY_META: Record<
  CurrencyCode,
  { min: number; max: number; step: number; defaultBudget: number; presets: number[] }
> = {
  KZT: {
    min: 200000,
    max: 5000000,
    step: 50000,
    defaultBudget: 900000,
    presets: [400000, 700000, 1000000, 1500000, 2500000],
  },
  USD: {
    min: 400,
    max: 10000,
    step: 100,
    defaultBudget: 1800,
    presets: [800, 1500, 2500, 4000, 6500],
  },
  EUR: {
    min: 400,
    max: 9500,
    step: 100,
    defaultBudget: 1700,
    presets: [800, 1500, 2200, 3500, 6000],
  },
  RUB: {
    min: 40000,
    max: 900000,
    step: 10000,
    defaultBudget: 160000,
    presets: [80000, 140000, 200000, 350000, 600000],
  },
}

export interface TripEvaluation {
  city: City
  days: TripDays
  nights: number
  flightUsd: number
  hotelNightUsd: number
  hotelTotalUsd: number
  foodTotalUsd: number
  activitiesTotalUsd: number
  dailyGroundUsd: number
  totalUsd: number
  surplusUsd: number
  surplusRatio: number
  tier: Tier
}

/** Transparent distance-based economy round-trip flight estimate (USD) */
export function estimateRoundTripFlightUsd(km: number, mode: LifestyleMode): number {
  if (km < 50) return 0
  let economy: number
  if (km < 1200) economy = Math.round(140 + km * 0.11)
  else if (km < 3800) economy = Math.round(210 + km * 0.085)
  else if (km < 8000) economy = Math.round(330 + km * 0.072)
  else economy = Math.round(520 + km * 0.062)
  // Comfort+ / Lux reflects better airline / extra baggage / direct flight
  if (mode === 'lean') return Math.round(economy * 0.88)
  if (mode === 'comfort') return Math.round(economy * 1.45)
  return economy
}

export function evaluateTrip(
  city: City,
  homeCity: City,
  budgetUsd: number,
  days: TripDays,
  mode: LifestyleMode,
  includeFlight = true
): TripEvaluation {
  const nights = Math.max(1, days - 1)
  const km = distanceKm(homeCity.lat, homeCity.lng, city.lat, city.lng)
  const flightUsd = includeFlight ? estimateRoundTripFlightUsd(km, mode) : 0

  // Calibrate 4-star / good Airbnb nightly rate from city's central rent & meal index
  const baseHotelNight = Math.round(Math.max(36, Math.min(285, city.rentCenter * 0.062 + city.meal * 1.9)))
  const hotelNightUsd =
    mode === 'lean'
      ? Math.round(baseHotelNight * 0.56)
      : mode === 'balanced'
        ? baseHotelNight
        : Math.round(baseHotelNight * 1.95)
  const hotelTotalUsd = hotelNightUsd * nights

  // Tourist eats out (2 meals + coffee + snacks)
  const baseFoodDay = Math.round(city.meal * 2.15 + city.coffee * 1.8)
  const foodDayUsd =
    mode === 'lean'
      ? Math.round(baseFoodDay * 0.68)
      : mode === 'balanced'
        ? baseFoodDay
        : Math.round(baseFoodDay * 1.75)
  const foodTotalUsd = foodDayUsd * days

  // Museums, urban transit, taxis, local tours
  const baseActDay = Math.round(Math.max(14, city.transport * 0.22 + city.meal * 0.95))
  const actDayUsd =
    mode === 'lean'
      ? Math.round(baseActDay * 0.65)
      : mode === 'balanced'
        ? baseActDay
        : Math.round(baseActDay * 1.85)
  const activitiesTotalUsd = actDayUsd * days

  const dailyGroundUsd = hotelNightUsd + foodDayUsd + actDayUsd
  const totalUsd = flightUsd + hotelTotalUsd + foodTotalUsd + activitiesTotalUsd
  const surplusUsd = budgetUsd - totalUsd
  const surplusRatio = budgetUsd > 0 ? surplusUsd / budgetUsd : -1

  let tier: Tier
  if (surplusUsd < 0) tier = 'deficit'
  else if (surplusRatio < 0.1) tier = 'tight'
  else if (surplusRatio < 0.28) tier = 'comfortable'
  else tier = 'abundant'

  return {
    city,
    days,
    nights,
    flightUsd,
    hotelNightUsd,
    hotelTotalUsd,
    foodTotalUsd,
    activitiesTotalUsd,
    dailyGroundUsd,
    totalUsd,
    surplusUsd,
    surplusRatio,
    tier,
  }
}

export function equivalentIncomeUsd(homeEval: CityEvaluation, targetEval: CityEvaluation, incomeUsd: number): number {
  if (homeEval.totalUsd <= 0) return incomeUsd
  return Math.round((incomeUsd * targetEval.totalUsd) / homeEval.totalUsd)
}

export function formatMoney(amountUsd: number, currency: CurrencyCode, rates: RatesMap, signed = false): string {
  const converted = amountUsd * rates[currency]
  const abs = Math.abs(converted)
  const rounded = currency === 'KZT' || currency === 'RUB' ? Math.round(abs / 100) * 100 : Math.round(abs)
  const formatted = rounded.toLocaleString('ru-RU')
  const sign = converted < 0 ? '−' : signed && converted > 0 ? '+' : ''
  const sym = CURRENCY_META[currency].symbol
  if (currency === 'USD' || currency === 'EUR') return `${sign}${sym}${formatted}`
  return `${sign}${formatted} ${sym}`
}

export function formatUnitPrice(amountUsd: number, currency: CurrencyCode, rates: RatesMap): string {
  const converted = amountUsd * rates[currency]
  const sym = CURRENCY_META[currency].symbol
  if (currency === 'USD' || currency === 'EUR') {
    return `${sym}${converted < 20 ? converted.toFixed(1) : Math.round(converted).toLocaleString('ru-RU')}`
  }
  const rounded = converted > 500 ? Math.round(converted / 50) * 50 : Math.round(converted)
  return `${rounded.toLocaleString('ru-RU')} ${sym}`
}

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export function flightTimeLabel(km: number, en: boolean): string {
  if (km < 50) return en ? 'Home city' : 'Ваш город'
  const hours = km / 810 + 0.5
  const h = Math.floor(hours)
  const m = Math.round((hours - h) * 60)
  return en ? `~${h}h ${m}m flight` : `~${h} ч ${m} м полёта`
}

export function localClock(timezone: string, now: Date, en: boolean): { time: string; isNight: boolean; hour: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12')
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00'
  const time = `${String(hour).padStart(2, '0')}:${minute}`
  const isNight = hour < 6 || hour >= 20
  return { time, isNight, hour }
}

export function wmoLabel(code: number, en: boolean): string {
  if (code === 0) return en ? 'Clear sky' : 'Ясно'
  if (code <= 2) return en ? 'Partly cloudy' : 'Малооблачно'
  if (code === 3) return en ? 'Overcast' : 'Пасмурно'
  if (code <= 48) return en ? 'Fog' : 'Туман'
  if (code <= 57) return en ? 'Drizzle' : 'Морось'
  if (code <= 67) return en ? 'Rain' : 'Дождь'
  if (code <= 77) return en ? 'Snow' : 'Снег'
  if (code <= 82) return en ? 'Showers' : 'Ливень'
  if (code <= 86) return en ? 'Snow showers' : 'Снегопад'
  return en ? 'Thunderstorm' : 'Гроза'
}

/** Approximate antipode of the subsolar point (center of Earth's night hemisphere) for live day/night terminator */
export function nightCenter(date: Date): [number, number] {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0)
  const dayOfYear = Math.floor((date.getTime() - start) / 86400000)
  // Solar declination in degrees
  const decl = -23.44 * Math.cos(((2 * Math.PI) / 365) * (dayOfYear + 10))
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60
  const sunLng = (12 - utcHours) * 15
  const antipodeLng = ((sunLng + 180 + 540) % 360) - 180
  return [antipodeLng, -decl]
}

export function formatCoords(lat: number, lng: number): string {
  const fmt = (val: number, pos: string, neg: string) => {
    const abs = Math.abs(val)
    const d = Math.floor(abs)
    const m = Math.round((abs - d) * 60)
    return `${d}°${String(m).padStart(2, '0')}′${val >= 0 ? pos : neg}`
  }
  return `${fmt(lat, 'N', 'S')}  ${fmt(lng, 'E', 'W')}`
}

/** Authentic sky gradient driven by the city's actual local hour and live weather */
export function liveSkyTheme(hour: number, weatherCode?: number): {
  bg: string
  periodRu: string
  periodEn: string
} {
  const rainy = weatherCode !== undefined && weatherCode >= 51
  const cloudy = weatherCode !== undefined && weatherCode >= 3 && weatherCode < 51

  if (hour >= 5 && hour < 8) {
    return {
      bg: 'linear-gradient(135deg, #2B3A67 0%, #6A5D7B 48%, #D98A6C 100%)',
      periodRu: 'Рассвет',
      periodEn: 'Dawn',
    }
  }
  if (hour >= 8 && hour < 17) {
    if (rainy) {
      return {
        bg: 'linear-gradient(135deg, #334155 0%, #475569 55%, #64748B 100%)',
        periodRu: 'День',
        periodEn: 'Day',
      }
    }
    if (cloudy) {
      return {
        bg: 'linear-gradient(135deg, #3B556E 0%, #5C7C99 58%, #8BA5BD 100%)',
        periodRu: 'День',
        periodEn: 'Day',
      }
    }
    return {
      bg: 'linear-gradient(135deg, #1E4E8C 0%, #2F74B5 55%, #5FA3D6 100%)',
      periodRu: 'День',
      periodEn: 'Day',
    }
  }
  if (hour >= 17 && hour < 20) {
    return {
      bg: 'linear-gradient(135deg, #27325B 0%, #7C4D6B 52%, #D47A57 100%)',
      periodRu: 'Закат',
      periodEn: 'Sunset',
    }
  }
  return {
    bg: 'linear-gradient(135deg, #0D1426 0%, #17233E 58%, #243559 100%)',
    periodRu: 'Ночь',
    periodEn: 'Night',
  }
}
