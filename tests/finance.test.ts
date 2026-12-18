import test from 'node:test'
import assert from 'node:assert/strict'
import { CITIES } from '../data/cities'
import { CITY_REALITY } from '../data/reality'
import {
  FALLBACK_RATES,
  distanceKm,
  equivalentIncomeUsd,
  estimateRoundTripFlightUsd,
  evaluateCity,
  evaluateTrip,
  formatMoney,
  liveSkyTheme,
  nightCenter,
} from '../lib/finance'

test('dataset has 50 unique cities with valid coordinates and positive costs', () => {
  assert.equal(CITIES.length, 50)
  assert.equal(new Set(CITIES.map((c) => c.id)).size, 50)
  for (const c of CITIES) {
    assert.ok(c.lat >= -90 && c.lat <= 90, c.id)
    assert.ok(c.lng >= -180 && c.lng <= 180, c.id)
    assert.ok(c.rentCenter > c.rentOuter, c.id)
    assert.ok(c.food > 0 && c.coffee > 0, c.id)
  }
})

test('evaluateCity classifies abundant vs deficit accurately', () => {
  const almaty = CITIES.find((c) => c.id === 'almaty')!
  const zurich = CITIES.find((c) => c.id === 'zurich')!
  const evAlmaty = evaluateCity(almaty, 3000, 'balanced')
  const evZurich = evaluateCity(zurich, 3000, 'balanced')
  assert.equal(evAlmaty.tier, 'abundant')
  assert.ok(evAlmaty.surplusUsd > 1200)
  assert.equal(evZurich.tier, 'deficit')
  assert.ok(evZurich.surplusUsd < 0)
})

test('equivalentIncomeUsd scales proportionally between cities', () => {
  const almaty = evaluateCity(CITIES.find((c) => c.id === 'almaty')!, 2000, 'balanced')
  const zurich = evaluateCity(CITIES.find((c) => c.id === 'zurich')!, 2000, 'balanced')
  const needed = equivalentIncomeUsd(almaty, zurich, 2000)
  assert.ok(needed > 5000, `Expected > 5000, got ${needed}`)
})

test('great-circle distance Almaty to Tokyo is ~5300 km', () => {
  const almaty = CITIES.find((c) => c.id === 'almaty')!
  const tokyo = CITIES.find((c) => c.id === 'tokyo')!
  const km = distanceKm(almaty.lat, almaty.lng, tokyo.lat, tokyo.lng)
  assert.ok(km > 5100 && km < 5600, `Got ${km} km`)
})

test('formatMoney formats currencies cleanly', () => {
  assert.ok(formatMoney(1000, 'USD', FALLBACK_RATES).startsWith('$'))
  assert.ok(formatMoney(1000, 'KZT', FALLBACK_RATES).endsWith('₸'))
  assert.ok(formatMoney(-500, 'USD', FALLBACK_RATES, true).startsWith('−$'))
})

test('evaluateCity sums all 5 categories exactly across all lifestyles', () => {
  for (const mode of ['lean', 'balanced', 'comfort'] as const) {
    for (const c of CITIES) {
      const ev = evaluateCity(c, 3000, mode)
      assert.equal(
        ev.totalUsd,
        ev.rentUsd + ev.foodUsd + ev.transportUsd + ev.utilitiesUsd + ev.leisureUsd,
        `${c.id} ${mode}`
      )
      assert.equal(ev.surplusUsd, 3000 - ev.totalUsd)
    }
  }
})

test('all 50 cities have local reality explanations and short-term stay math', () => {
  for (const c of CITIES) {
    assert.ok(CITY_REALITY[c.id]?.ru && CITY_REALITY[c.id]?.en, `missing reality for ${c.id}`)
    const longEv = evaluateCity(c, 3000, 'balanced', 'long')
    const shortEv = evaluateCity(c, 3000, 'balanced', 'short')
    assert.ok(shortEv.rentUsd > longEv.rentUsd, `${c.id} short rent should exceed long rent`)
    assert.ok(shortEv.utilitiesUsd < longEv.utilitiesUsd, `${c.id} short utilities should be lower`)
  }
})

test('evaluateTrip computes flight + hotel + food + activities accurately', () => {
  const almaty = CITIES.find((c) => c.id === 'almaty')!
  const tokyo = CITIES.find((c) => c.id === 'tokyo')!
  const withFlight = evaluateTrip(tokyo, almaty, 2000, 7, 'balanced', true)
  const noFlight = evaluateTrip(tokyo, almaty, 2000, 7, 'balanced', false)
  assert.equal(noFlight.flightUsd, 0)
  assert.ok(withFlight.flightUsd > 500 && withFlight.flightUsd < 1000)
  assert.equal(
    withFlight.totalUsd,
    withFlight.flightUsd + withFlight.hotelTotalUsd + withFlight.foodTotalUsd + withFlight.activitiesTotalUsd
  )
  assert.equal(withFlight.totalUsd - noFlight.totalUsd, withFlight.flightUsd)
  assert.equal(estimateRoundTripFlightUsd(0, 'balanced'), 0)
})

test('liveSkyTheme and nightCenter produce valid outputs', () => {
  assert.equal(liveSkyTheme(6).periodEn, 'Dawn')
  assert.equal(liveSkyTheme(13, 0).periodEn, 'Day')
  assert.equal(liveSkyTheme(18).periodEn, 'Sunset')
  assert.equal(liveSkyTheme(23).periodEn, 'Night')
  const [lng, lat] = nightCenter(new Date('2026-06-21T12:00:00Z'))
  assert.ok(lng >= -180 && lng <= 180)
  assert.ok(lat >= -24 && lat <= 24)
})
