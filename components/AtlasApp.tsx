'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeftRight,
  Briefcase,
  Clock,
  Cloud,
  Info,
  List,
  Luggage,
  MapPin,
  Moon,
  Plane,
  Search,
  Share2,
  Shuffle,
  Sun,
  Wind,
  X,
} from 'lucide-react'
import { CITIES, CityTag } from '../data/cities'
import { CITY_REALITY } from '../data/reality'
import {
  AppMode,
  CURRENCY_META,
  CurrencyCode,
  FALLBACK_RATES,
  LifestyleMode,
  RatesMap,
  StayLength,
  TRIP_CURRENCY_META,
  TripDays,
  distanceKm,
  equivalentIncomeUsd,
  evaluateCity,
  evaluateTrip,
  flightTimeLabel,
  formatMoney,
  formatUnitPrice,
  liveSkyTheme,
  localClock,
  wmoLabel,
} from '../lib/finance'
import WorldMap, { MapFocus, TIER_COLOR } from './WorldMap'
import StoryCardModal from './StoryCardModal'
import SourcesModal from './SourcesModal'

interface WeatherData {
  temp: number
  feelsLike: number
  windKmh: number
  code: number
  isDay: boolean
  live: boolean
}

type SortKey = 'surplus' | 'cheapest' | 'sun' | 'safety' | 'internet' | 'distance'
type FilterKey = 'all' | 'affordable' | CityTag

export default function AtlasApp() {
  const [en, setEn] = useState(false)
  const [dark, setDark] = useState(false)
  const [appMode, setAppMode] = useState<AppMode>('living')
  const [currency, setCurrency] = useState<CurrencyCode>('KZT')

  // Living mode state
  const [incomeLocal, setIncomeLocal] = useState(1500000)
  const [mode, setMode] = useState<LifestyleMode>('balanced')
  const [stay, setStay] = useState<StayLength>('long')

  // Tourism mode state
  const [tripBudgetLocal, setTripBudgetLocal] = useState(900000)
  const [tripDays, setTripDays] = useState<TripDays>(7)
  const [tripStyle, setTripStyle] = useState<LifestyleMode>('balanced')
  const [includeFlight, setIncludeFlight] = useState(true)

  // Shared navigation & UI state
  const [homeId, setHomeId] = useState('almaty')
  const [selectedId, setSelectedId] = useState('lisbon')
  const [compareId, setCompareId] = useState<string | null>(null)
  const [focus, setFocus] = useState<MapFocus>('world')
  const [filter, setFilter] = useState<FilterKey>('all')
  const [sortBy, setSortBy] = useState<SortKey>('surplus')
  const [query, setQuery] = useState('')
  const [rates, setRates] = useState<RatesMap>(FALLBACK_RATES)
  const [weatherByCity, setWeatherByCity] = useState<Record<string, WeatherData>>({})
  const [now, setNow] = useState<Date | null>(null)
  const [showShare, setShowShare] = useState(false)
  const [showSources, setShowSources] = useState(false)
  const [showList, setShowList] = useState(false)

  useEffect(() => {
    setNow(new Date())
    const timer = setInterval(() => setNow(new Date()), 30000)

    try {
      const savedTheme = localStorage.getItem('atlasTheme')
      if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        setDark(true)
      }
      if (localStorage.getItem('atlasLang') === 'en') setEn(true)

      const sp = new URLSearchParams(window.location.search)
      const tab = sp.get('tab')
      if (tab === 'tourism') setAppMode('tourism')
      const cur = sp.get('cur') as CurrencyCode | null
      const activeCur: CurrencyCode = cur && cur in CURRENCY_META ? cur : 'KZT'
      if (cur && cur in CURRENCY_META) setCurrency(cur)
      const inc = Number(sp.get('inc'))
      if (Number.isFinite(inc) && inc >= 300 && inc <= 25000) {
        const meta = CURRENCY_META[activeCur]
        const snapped = Math.round((inc * FALLBACK_RATES[activeCur]) / meta.step) * meta.step
        setIncomeLocal(Math.max(meta.min, Math.min(meta.max, snapped)))
      }
      const h = sp.get('home')
      if (h && CITIES.some((c) => c.id === h)) setHomeId(h)
      const c = sp.get('city')
      if (c && CITIES.some((x) => x.id === c)) setSelectedId(c)
      const st = sp.get('style') as LifestyleMode | null
      if (st && ['lean', 'balanced', 'comfort'].includes(st)) setMode(st)
    } catch {}

    fetch('/api/rates')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: RatesMap | null) => {
        if (data && data.KZT) setRates(data)
      })
      .catch(() => {})

    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const idsToLoad = [selectedId, compareId].filter((id): id is string => Boolean(id))
    for (const id of idsToLoad) {
      if (weatherByCity[id]) continue
      const city = CITIES.find((c) => c.id === id)
      if (!city) continue
      fetch(`/api/weather?lat=${city.lat}&lng=${city.lng}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: WeatherData | null) => {
          if (data) setWeatherByCity((prev) => ({ ...prev, [id]: data }))
        })
        .catch(() => {})
    }
  }, [selectedId, compareId, weatherByCity])

  function toggleTheme() {
    const next = !dark
    setDark(next)
    document.documentElement.dataset.theme = next ? 'dark' : 'light'
    try {
      localStorage.setItem('atlasTheme', next ? 'dark' : 'light')
    } catch {}
  }

  function toggleLang() {
    const next = !en
    setEn(next)
    document.documentElement.lang = next ? 'en' : 'ru'
    try {
      localStorage.setItem('atlasLang', next ? 'en' : 'ru')
    } catch {}
  }

  const homeCity = useMemo(
    () => CITIES.find((c) => c.id === homeId) || CITIES[0],
    [homeId]
  )

  const incomeUsd = incomeLocal / rates[currency]
  const tripBudgetUsd = tripBudgetLocal / rates[currency]

  const livingEvaluations = useMemo(
    () => CITIES.map((city) => evaluateCity(city, incomeUsd, mode, stay)),
    [incomeUsd, mode, stay]
  )

  const tripEvaluations = useMemo(
    () =>
      CITIES.map((city) =>
        evaluateTrip(city, homeCity, tripBudgetUsd, tripDays, tripStyle, includeFlight)
      ),
    [homeCity, tripBudgetUsd, tripDays, tripStyle, includeFlight]
  )

  const isTourism = appMode === 'tourism'
  const activeEvaluations = isTourism ? tripEvaluations : livingEvaluations

  const homeLiving = useMemo(
    () => livingEvaluations.find((e) => e.city.id === homeId) || livingEvaluations[0],
    [livingEvaluations, homeId]
  )

  const selectedLiving = useMemo(
    () => livingEvaluations.find((e) => e.city.id === selectedId) || livingEvaluations[0],
    [livingEvaluations, selectedId]
  )

  const selectedTrip = useMemo(
    () => tripEvaluations.find((e) => e.city.id === selectedId) || tripEvaluations[0],
    [tripEvaluations, selectedId]
  )

  const compareLiving = useMemo(
    () => (compareId ? livingEvaluations.find((e) => e.city.id === compareId) || null : null),
    [livingEvaluations, compareId]
  )

  const compareTrip = useMemo(
    () => (compareId ? tripEvaluations.find((e) => e.city.id === compareId) || null : null),
    [tripEvaluations, compareId]
  )

  const activeSelected = isTourism ? selectedTrip : selectedLiving
  const activeHome = isTourism
    ? tripEvaluations.find((e) => e.city.id === homeId) || tripEvaluations[0]
    : homeLiving

  const filteredEvaluations = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = activeEvaluations.filter((ev) => {
      if (q) {
        const hay = `${ev.city.ru} ${ev.city.en} ${ev.city.countryRu} ${ev.city.countryEn}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (filter === 'affordable') return ev.tier === 'abundant' || ev.tier === 'comfortable'
      if (filter !== 'all') return ev.city.tags.includes(filter)
      return true
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'surplus') return b.surplusUsd - a.surplusUsd
      if (sortBy === 'cheapest') return a.totalUsd - b.totalUsd
      if (sortBy === 'sun') return b.city.sunDays - a.city.sunDays
      if (sortBy === 'safety') return b.city.safety - a.city.safety
      if (sortBy === 'internet') return b.city.internetMbps - a.city.internetMbps
      const da = distanceKm(homeCity.lat, homeCity.lng, a.city.lat, a.city.lng)
      const db = distanceKm(homeCity.lat, homeCity.lng, b.city.lat, b.city.lng)
      return da - db
    })
  }, [activeEvaluations, query, filter, sortBy, homeCity])

  const visibleIds = useMemo(
    () => new Set(filteredEvaluations.map((e) => e.city.id)),
    [filteredEvaluations]
  )

  const stats = useMemo(() => {
    let abundant = 0
    let comfortable = 0
    let tight = 0
    let deficit = 0
    for (const e of activeEvaluations) {
      if (e.tier === 'abundant') abundant++
      else if (e.tier === 'comfortable') comfortable++
      else if (e.tier === 'tight') tight++
      else deficit++
    }
    return { abundant, comfortable, tight, deficit, ok: abundant + comfortable }
  }, [activeEvaluations])

  const curMeta = CURRENCY_META[currency]
  const tripMeta = TRIP_CURRENCY_META[currency]

  function switchCurrency(nextCur: CurrencyCode) {
    if (nextCur === currency) return
    const nextLivMeta = CURRENCY_META[nextCur]
    const nextTripMeta = TRIP_CURRENCY_META[nextCur]

    const convLiv = (incomeLocal / rates[currency]) * rates[nextCur]
    const snapLiv = Math.round(convLiv / nextLivMeta.step) * nextLivMeta.step
    setIncomeLocal(Math.max(nextLivMeta.min, Math.min(nextLivMeta.max, snapLiv)))

    const convTrip = (tripBudgetLocal / rates[currency]) * rates[nextCur]
    const snapTrip = Math.round(convTrip / nextTripMeta.step) * nextTripMeta.step
    setTripBudgetLocal(Math.max(nextTripMeta.min, Math.min(nextTripMeta.max, snapTrip)))

    setCurrency(nextCur)
  }

  function pickRandom() {
    const pool = activeEvaluations.filter((e) => e.city.id !== selectedId && e.city.id !== homeId)
    const pick = pool[Math.floor(Math.random() * pool.length)]
    if (pick) setSelectedId(pick.city.id)
    setFocus('world')
  }

  const dist = distanceKm(
    homeCity.lat,
    homeCity.lng,
    activeSelected.city.lat,
    activeSelected.city.lng
  )
  const eqUsd = equivalentIncomeUsd(homeLiving, selectedLiving, incomeUsd)
  const clock = now ? localClock(activeSelected.city.timezone, now, en) : null
  const weather = weatherByCity[activeSelected.city.id]
  const sky = liveSkyTheme(clock?.hour ?? 12, weather?.live ? weather.code : undefined)
  const activeBudgetUsd = isTourism ? tripBudgetUsd : incomeUsd
  const spentPct = Math.min(
    100,
    Math.round((activeSelected.totalUsd / Math.max(1, activeBudgetUsd)) * 100)
  )
  const reality = CITY_REALITY[activeSelected.city.id]

  const livingParts: { label: string; usd: number }[] = [
    {
      label:
        stay === 'short'
          ? en
            ? '1BR Airbnb (1 month)'
            : 'Аренда на 1 мес (Airbnb)'
          : en
            ? '1BR Lease (6–12 mo)'
            : 'Аренда (долгосрок 6–12 мес)',
      usd: selectedLiving.rentUsd,
    },
    { label: en ? 'Food & dining' : 'Еда и кафе', usd: selectedLiving.foodUsd },
    { label: en ? 'Leisure & gym' : 'Досуг и спорт', usd: selectedLiving.leisureUsd },
    {
      label:
        stay === 'short'
          ? en
            ? 'Mobile / eSIM'
            : 'Связь / eSIM (ЖКХ в аренде)'
          : en
            ? 'Utilities & fiber'
            : 'Коммуналка и интернет',
      usd: selectedLiving.utilitiesUsd,
    },
    { label: en ? 'Transport' : 'Транспорт', usd: selectedLiving.transportUsd },
  ]

  const tripParts: { label: string; usd: number }[] = [
    {
      label: includeFlight
        ? en
          ? `Round-trip flight (from ${homeCity.en})`
          : `Перелёт туда-обратно (из: ${homeCity.ru})`
        : en
          ? 'Flight excluded'
          : 'Перелёт не включён',
      usd: selectedTrip.flightUsd,
    },
    {
      label: en
        ? `Hotel / stay (${selectedTrip.nights} nights · ${formatMoney(selectedTrip.hotelNightUsd, currency, rates)}/n)`
        : `Отель / жильё (${selectedTrip.nights} ноч. · ${formatMoney(selectedTrip.hotelNightUsd, currency, rates)}/н)`,
      usd: selectedTrip.hotelTotalUsd,
    },
    {
      label: en ? `Dining & coffee (${tripDays} days)` : `Еда и кофе (${tripDays} дн.)`,
      usd: selectedTrip.foodTotalUsd,
    },
    {
      label: en ? `Sights, museums & transit (${tripDays} days)` : `Экскурсии, музеи и такси (${tripDays} дн.)`,
      usd: selectedTrip.activitiesTotalUsd,
    },
  ]

  const activeParts = isTourism ? tripParts : livingParts

  return (
    <div className="app-viewport">
      {/* Full-Viewport Interactive Map Layer */}
      <div className="map-layer">
        <WorldMap
          evaluations={activeEvaluations}
          visibleIds={visibleIds}
          selectedId={selectedId}
          homeId={homeId}
          focus={focus}
          currency={currency}
          rates={rates}
          now={now}
          en={en}
          isTourism={isTourism}
          onSelect={setSelectedId}
        />
      </div>

      {/* Mobile One-Thumb Quick City Strip right below the map */}
      <div className="mobile-city-strip" aria-label={en ? 'Quick city picker' : 'Быстрый выбор города'}>
        {['tokyo', 'lisbon', 'dubai', 'bali', 'istanbul', 'bangkok', 'tbilisi', 'paris', 'london', 'new-york', 'rio', 'zurich', 'seoul', 'almaty'].map((cid) => {
          const ev = activeEvaluations.find((e) => e.city.id === cid)
          if (!ev) return null
          const active = ev.city.id === selectedId
          return (
            <button
              key={cid}
              type="button"
              className={active ? 'quick-city active' : 'quick-city'}
              onClick={() => setSelectedId(cid)}
            >
              <i className="dot" style={{ background: TIER_COLOR[ev.tier] }} />
              <span>{en ? ev.city.en : ev.city.ru}</span>
            </button>
          )
        })}
      </div>

      {/* Floating Top Bar */}
      <header className="float-top">
        <div className="float-group top-primary">
          <div className="brand-capsule">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <circle cx="10" cy="10" r="8" />
              <ellipse cx="10" cy="10" rx="3.6" ry="8" />
              <line x1="2" y1="10" x2="18" y2="10" />
            </svg>
            <strong>ATLAS</strong>
          </div>

          {/* Primary Mode Switcher: Living vs Tourism */}
          <div className="mode-capsule desktop-mode-capsule" role="tablist" aria-label={en ? 'Mode' : 'Режим'}>
            <button
              type="button"
              role="tab"
              aria-selected={!isTourism}
              className={!isTourism ? 'active' : ''}
              onClick={() => setAppMode('living')}
            >
              <Briefcase size={13} />
              <span>{en ? 'Living' : 'Жить'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isTourism}
              className={isTourism ? 'active' : ''}
              onClick={() => setAppMode('tourism')}
            >
              <Luggage size={13} />
              <span>{en ? 'Tourism' : 'Туризм'}</span>
            </button>
          </div>

          <div className="segmented-capsule hide-lg">
            {(
              [
                ['world', 'Мир~World'],
                ['europe', 'Европа~Europe'],
                ['asia', 'Азия~Asia'],
                ['americas', 'Америка~Americas'],
              ] as const
            ).map(([f, lbl]) => (
              <button
                key={f}
                type="button"
                className={focus === f ? 'active' : ''}
                onClick={() => setFocus(f)}
              >
                {lbl.split('~')[+en]}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`capsule-btn hide-mobile-only ${showList ? 'active-capsule' : ''}`}
            onClick={() => setShowList((v) => !v)}
          >
            <List size={15} />
            <span>{en ? 'All 50' : 'Все 50'}</span>
          </button>

          <button
            type="button"
            className="capsule-btn hide-md"
            onClick={pickRandom}
            aria-label="Random city"
          >
            <Shuffle size={15} />
          </button>
        </div>

        <div className="float-group top-secondary">
          <label className="capsule-btn origin-capsule">
            <MapPin size={14} />
            <span className="hide-md">{en ? 'From:' : 'Из:'}</span>
            <select
              aria-label={en ? 'Home city' : 'Ваш город'}
              value={homeId}
              onChange={(e) => setHomeId(e.target.value)}
            >
              {CITIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {en ? c.en : c.ru}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="capsule-btn hide-sm"
            onClick={() => setShowSources(true)}
            aria-label={en ? 'Data sources' : 'Источники данных'}
          >
            <Info size={15} />
            <span className="hide-lg">{en ? 'Sources' : 'Данные'}</span>
          </button>

          <button type="button" className="capsule-btn mono hide-sm" onClick={toggleLang}>
            {en ? 'EN' : 'RU'}
          </button>

          <button type="button" className="capsule-btn" onClick={toggleTheme} aria-label="Theme">
            {dark ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <button type="button" className="stories-capsule" onClick={() => setShowShare(true)}>
            <Share2 size={14} />
            <span>{en ? 'Stories' : 'В Stories'}</span>
          </button>
        </div>

        {/* Dedicated Mobile Full-Width Mode & Region Row */}
        <div className="mobile-subbar">
          <div className="mobile-mode-tabs" role="tablist" aria-label={en ? 'Mode' : 'Режим'}>
            <button
              type="button"
              role="tab"
              aria-selected={!isTourism}
              className={!isTourism ? 'active' : ''}
              onClick={() => setAppMode('living')}
            >
              <Briefcase size={14} />
              <span>{en ? 'Living' : 'Жить'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isTourism}
              className={isTourism ? 'active' : ''}
              onClick={() => setAppMode('tourism')}
            >
              <Luggage size={14} />
              <span>{en ? 'Tourism' : 'Туризм'}</span>
            </button>
          </div>
          <div className="mobile-region-row">
            {(
              [
                ['world', 'Мир~World'],
                ['europe', 'Европа~Europe'],
                ['asia', 'Азия~Asia'],
                ['americas', 'Америка~Americas'],
              ] as const
            ).map(([f, lbl]) => (
              <button
                key={f}
                type="button"
                className={focus === f ? 'active' : ''}
                onClick={() => setFocus(f)}
              >
                {lbl.split('~')[+en]}
              </button>
            ))}
            <button type="button" className="mob-rand" onClick={pickRandom} aria-label="Random city">
              <Shuffle size={13} />
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Over 50-City List Drawer */}
      <aside
        className={`list-drawer ${showList ? 'open' : ''}`}
        aria-label={en ? 'Cities list' : 'Список городов'}
      >
        <div className="drawer-head">
          <div>
            <h3>
              {isTourism
                ? en
                  ? `50 Trips · ${tripDays} days`
                  : `50 направлений · ${tripDays} дн.`
                : en
                  ? '50 World Cities'
                  : '50 городов мира'}
            </h3>
            <small>
              {isTourism
                ? en
                  ? `${includeFlight ? 'Flight + hotel + food + sights' : 'Hotel + food + sights (no flight)'}`
                  : `${includeFlight ? 'Перелёт туда-обратно + отель + еда + досуг' : 'Отель + еда + досуг (без перелёта)'}`
                : en
                  ? 'Full monthly living cost (rent + food + life) & free cash'
                  : 'Полная стоимость жизни в месяц (аренда + еда + быт) и остаток'}
            </small>
          </div>
          <button
            type="button"
            className="close-x hide-mobile-only"
            aria-label="Close list"
            onClick={() => setShowList(false)}
          >
            <X size={16} />
          </button>
        </div>

        <div className="drawer-controls">
          <label className="drawer-search">
            <Search size={14} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={en ? 'Search city or country...' : 'Поиск города или страны...'}
              aria-label={en ? 'Search cities' : 'Поиск городов'}
            />
          </label>

          <select
            className="drawer-sort"
            aria-label={en ? 'Sort cities' : 'Сортировка'}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
          >
            <option value="surplus">{en ? 'Best budget fit' : 'Больше остаток'}</option>
            <option value="cheapest">
              {isTourism
                ? en
                  ? 'Cheapest trip'
                  : 'Дешевле поездка'
                : en
                  ? 'Lowest total cost'
                  : 'Дешевле жизнь'}
            </option>
            <option value="sun">{en ? 'Most sunshine' : 'Больше солнца'}</option>
            <option value="safety">{en ? 'Safest' : 'Безопасность'}</option>
            <option value="internet">{en ? 'Fastest internet' : 'Интернет'}</option>
            <option value="distance">{en ? 'Closest flight' : 'Ближе лететь'}</option>
          </select>
        </div>

        <div className="drawer-chips">
          {(
            [
              ['all', 'Все~All'],
              ['affordable', `По бюджету (${stats.ok})~In budget (${stats.ok})`],
              ['sea', 'У моря~Sea'],
              ['mountains', 'Горы~Mountains'],
              ['nomad', 'Кочевники~Nomad'],
              ['sun', 'Солнце~Sun'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              className={filter === k ? 'mini-chip active' : 'mini-chip'}
              onClick={() => setFilter(k)}
            >
              {lbl.split('~')[+en]}
            </button>
          ))}
        </div>

        <div className="drawer-cols mono">
          <span>{en ? 'CITY' : 'ГОРОД'}</span>
          <span className="align-r">
            {isTourism
              ? en
                ? 'LEFT / TRIP'
                : 'ОСТАТОК / ПОЕЗДКА'
              : en
                ? 'LEFT / COSTS'
                : 'ОСТАТОК / ТРАТЫ'}
          </span>
        </div>

        <div className="drawer-list">
          {filteredEvaluations.map((ev) => {
            const active = ev.city.id === selectedId
            const subtitle =
              'flightUsd' in ev
                ? includeFlight && ev.flightUsd > 0
                  ? `${en ? ev.city.countryEn : ev.city.countryRu} · ${en ? 'flight' : 'перелёт'} ${formatMoney(ev.flightUsd, currency, rates)}`
                  : `${en ? ev.city.countryEn : ev.city.countryRu} · ${formatMoney(ev.hotelNightUsd, currency, rates)}/${en ? 'n' : 'н'}`
                : `${en ? ev.city.countryEn : ev.city.countryRu} · ${en ? 'rent' : 'аренда'} ${formatMoney(ev.rentUsd, currency, rates)}`

            return (
              <button
                key={ev.city.id}
                type="button"
                className={active ? 'city-row active' : 'city-row'}
                onClick={() => {
                  setSelectedId(ev.city.id)
                  setShowList(false)
                  if (window.innerWidth <= 1020) {
                    document.querySelector('.city-sheet')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                }}
              >
                <div className="cr-city">
                  <i className="dot" style={{ background: TIER_COLOR[ev.tier] }} />
                  <div className="cr-titles">
                    <b>{en ? ev.city.en : ev.city.ru}</b>
                    <small>{subtitle}</small>
                  </div>
                </div>
                <div className="cr-nums mono">
                  <span className="cr-surplus" style={{ color: TIER_COLOR[ev.tier] }}>
                    {formatMoney(ev.surplusUsd, currency, rates, true)}
                  </span>
                  <span className="cr-total">
                    {formatMoney(ev.totalUsd, currency, rates)}
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      </aside>

      {/* Floating Bottom-Left Tactile Dock (adapts to Living or Tourism) */}
      <section
        className="income-dock"
        aria-label={isTourism ? (en ? 'Trip budget' : 'Бюджет поездки') : en ? 'Income simulator' : 'Симулятор дохода'}
      >
        <div className="dock-summary">
          <div className="dock-headline">
            <span className="dock-score" style={{ color: TIER_COLOR.abundant }}>
              {stats.ok} {en ? 'of' : 'из'} {activeEvaluations.length}
            </span>
            <span>
              {isTourism
                ? en
                  ? `trips fit (${tripDays}d)`
                  : `городов на ${tripDays} дн.`
                : en
                  ? 'cities fit your budget'
                  : 'городов по карману'}
            </span>
          </div>

          <div className="dock-counts mono">
            <span title={en ? 'Abundant buffer' : 'С запасом'}>
              <i className="dot" style={{ background: TIER_COLOR.abundant }} />
              {stats.abundant} <small>{en ? 'free' : 'запас'}</small>
            </span>
            <span title={en ? 'Comfortable' : 'Норма'}>
              <i className="dot" style={{ background: TIER_COLOR.comfortable }} />
              {stats.comfortable} <small>{en ? 'ok' : 'норма'}</small>
            </span>
            <span title={en ? 'Tight' : 'Впритык'}>
              <i className="dot" style={{ background: TIER_COLOR.tight }} />
              {stats.tight} <small>{en ? 'tight' : 'впритык'}</small>
            </span>
            <span title={en ? 'Over budget' : 'Минус'}>
              <i className="dot" style={{ background: TIER_COLOR.deficit }} />
              {stats.deficit} <small>{en ? 'short' : 'минус'}</small>
            </span>
          </div>
        </div>

        <div className="dock-row">
          <div>
            <span className="dock-label">
              {isTourism
                ? en
                  ? `Total trip budget (${tripDays} days)`
                  : `Бюджет на отпуск (${tripDays} дн.)`
                : en
                  ? 'Monthly income'
                  : 'Твой доход в месяц'}
            </span>
            <div className="dock-amount mono">
              {formatMoney(isTourism ? tripBudgetUsd : incomeUsd, currency, rates)}
            </div>
          </div>

          <div className="dock-switches">
            <div className="mini-seg" role="group" aria-label="Currency">
              {(['KZT', 'USD', 'EUR', 'RUB'] as CurrencyCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  className={currency === code ? 'active' : ''}
                  onClick={() => switchCurrency(code)}
                >
                  {CURRENCY_META[code].symbol}
                </button>
              ))}
            </div>

            {isTourism ? (
              <>
                <div className="mini-seg" role="group" aria-label="Trip days">
                  {([4, 7, 14] as TripDays[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={tripDays === d ? 'active' : ''}
                      onClick={() => setTripDays(d)}
                    >
                      {d} {en ? 'd' : 'дн'}
                    </button>
                  ))}
                </div>
                <div className="mini-seg" role="group" aria-label="Trip style">
                  {(
                    [
                      ['lean', 'Эконом~Budget'],
                      ['balanced', 'Комфорт~Mid'],
                      ['comfort', 'Люкс~Lux'],
                    ] as const
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      className={tripStyle === m ? 'active' : ''}
                      onClick={() => setTripStyle(m)}
                    >
                      {label.split('~')[+en]}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="mini-seg" role="group" aria-label="Lifestyle">
                  {(
                    [
                      ['lean', 'Эконом~Lean'],
                      ['balanced', 'Центр~Center'],
                      ['comfort', 'Комфорт+~Plus'],
                    ] as const
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      className={mode === m ? 'active' : ''}
                      onClick={() => setMode(m)}
                    >
                      {label.split('~')[+en]}
                    </button>
                  ))}
                </div>
                <div className="mini-seg" role="group" aria-label="Stay length">
                  <button
                    type="button"
                    className={stay === 'long' ? 'active' : ''}
                    onClick={() => setStay('long')}
                  >
                    {en ? 'Long-term' : 'Долгосрок'}
                  </button>
                  <button
                    type="button"
                    className={stay === 'short' ? 'active' : ''}
                    onClick={() => setStay('short')}
                  >
                    {en ? '1 mo Airbnb' : 'На 1 мес'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        <input
          type="range"
          className="dock-slider"
          aria-label={isTourism ? (en ? 'Trip budget slider' : 'Ползунок бюджета поездки') : en ? 'Monthly income slider' : 'Ползунок дохода'}
          min={isTourism ? tripMeta.min : curMeta.min}
          max={isTourism ? tripMeta.max : curMeta.max}
          step={isTourism ? tripMeta.step : curMeta.step}
          value={
            isTourism
              ? Math.min(tripMeta.max, Math.max(tripMeta.min, tripBudgetLocal))
              : Math.min(curMeta.max, Math.max(curMeta.min, incomeLocal))
          }
          onChange={(e) => {
            const val = Number(e.target.value)
            if (isTourism) setTripBudgetLocal(val)
            else setIncomeLocal(val)
          }}
        />

        <div className="dock-footer-row">
          <div className="dock-presets">
            {(isTourism ? tripMeta.presets : curMeta.presets).map((p) => {
              const curVal = isTourism ? tripBudgetLocal : incomeLocal
              const step = isTourism ? tripMeta.step : curMeta.step
              const active = Math.abs(curVal - p) < step
              return (
                <button
                  key={p}
                  type="button"
                  className={active ? 'preset-pill active' : 'preset-pill'}
                  onClick={() => (isTourism ? setTripBudgetLocal(p) : setIncomeLocal(p))}
                >
                  {p >= 1000000
                    ? `${(p / 1000000).toFixed(p % 1000000 === 0 ? 0 : 1)}M`
                    : p >= 10000
                      ? `${Math.round(p / 1000)}k`
                      : p.toLocaleString('ru-RU')}{' '}
                  {curMeta.symbol}
                </button>
              )
            })}
          </div>

          {isTourism && (
            <label className="flight-toggle">
              <input
                type="checkbox"
                checked={includeFlight}
                onChange={(e) => setIncludeFlight(e.target.checked)}
              />
              <Plane size={12} />
              <span>{en ? 'Round-trip flight' : 'С перелётом'}</span>
            </label>
          )}
        </div>
      </section>

      {/* Floating Right-Hand Flighty / Apple-Weather City Card */}
      <aside className="city-sheet" aria-label={en ? 'Selected city details' : 'Карточка города'}>
        <div className="sky-banner" style={{ background: sky.bg }}>
          <div className="sky-top">
            <span className="sky-country">
              {en ? activeSelected.city.countryEn : activeSelected.city.countryRu}
              {clock && (
                <>
                  {' · '}
                  <Clock size={12} /> {clock.time} ({en ? sky.periodEn : sky.periodRu})
                </>
              )}
            </span>

            <div className="sky-actions">
              <button
                type="button"
                className={`sky-btn ${compareId ? 'on' : ''}`}
                aria-label={en ? 'Compare cities' : 'Сравнить города'}
                title={en ? 'Compare cities' : 'Сравнить с другим городом'}
                onClick={() =>
                  setCompareId((prev) =>
                    prev ? null : homeId !== selectedId ? homeId : 'zurich'
                  )
                }
              >
                <ArrowLeftRight size={15} />
              </button>
            </div>
          </div>

          <div className="sky-main">
            <div>
              <h2>{en ? activeSelected.city.en : activeSelected.city.ru}</h2>
              <p>{en ? activeSelected.city.noteEn : activeSelected.city.noteRu}</p>
            </div>

            {weather?.live && (
              <div className="sky-temp">
                <strong className="mono">
                  {weather.temp > 0 ? `+${weather.temp}` : weather.temp}°
                </strong>
                <span>{wmoLabel(weather.code, en)}</span>
              </div>
            )}
          </div>

          <div className="sky-telemetry mono">
            <span>
              <Plane size={12} />{' '}
              {dist < 50
                ? en
                  ? 'Home base'
                  : 'Ваш город'
                : `${dist.toLocaleString('ru-RU')} ${en ? 'km' : 'км'} · ${flightTimeLabel(dist, en)}`}
            </span>
            {weather?.live ? (
              <span>
                <Wind size={12} /> {weather.windKmh} {en ? 'km/h' : 'км/ч'}
              </span>
            ) : (
              <span>
                <Cloud size={12} /> {activeSelected.city.sunDays}d ☀
              </span>
            )}
          </div>
        </div>

        <div className="sheet-body">
          <div className="budget-hero">
            <div className="bh-col">
              <span className="bh-label">
                {isTourism
                  ? en
                    ? `Trip total (${tripDays}d)`
                    : `Поездка (${tripDays} дн.)`
                  : en
                    ? 'Living costs / mo'
                    : 'Траты на жизнь / мес'}
              </span>
              <strong className="mono">{formatMoney(activeSelected.totalUsd, currency, rates)}</strong>
            </div>
            <div className="bh-col align-r">
              <span className="bh-label" style={{ color: TIER_COLOR[activeSelected.tier] }}>
                {activeSelected.surplusUsd >= 0
                  ? en
                    ? 'Leftover (+)'
                    : 'Останется (+)'
                  : en
                    ? 'Shortfall (−)'
                    : 'Не хватит (−)'}
              </span>
              <strong className="mono" style={{ color: TIER_COLOR[activeSelected.tier] }}>
                {formatMoney(activeSelected.surplusUsd, currency, rates, true)}
              </strong>
            </div>
          </div>

          <div className="gauge-wrap">
            <div className="gauge-track">
              <div
                className="gauge-fill"
                style={{
                  width: `${spentPct}%`,
                  background: TIER_COLOR[activeSelected.tier],
                }}
              />
            </div>
            <div className="gauge-labels">
              <span>
                {activeSelected.surplusUsd >= 0
                  ? en
                    ? `${spentPct}% of budget · ${100 - spentPct}% spare`
                    : `${spentPct}% бюджета · ${100 - spentPct}% про запас`
                  : en
                    ? `Over budget by ${formatMoney(-activeSelected.surplusUsd, currency, rates)}`
                    : `Выше бюджета на ${formatMoney(-activeSelected.surplusUsd, currency, rates)}`}
              </span>
              <span className="mono">
                {isTourism
                  ? `${formatMoney(selectedTrip.dailyGroundUsd, currency, rates)}/${en ? 'day' : 'дн'}`
                  : activeSelected.surplusUsd > 0
                    ? `${formatMoney(activeSelected.surplusUsd * 12, currency, rates, true)}${en ? '/yr' : '/год'}`
                    : ''}
              </span>
            </div>
          </div>

          {!isTourism && selectedLiving.city.id !== homeLiving.city.id && (
            <p className="equiv-note">
              {(() => {
                const ratio = selectedLiving.totalUsd / Math.max(1, homeLiving.totalUsd)
                const pricier = ratio >= 1
                const mult = (pricier ? ratio : 1 / ratio).toFixed(1)
                const selName = en ? selectedLiving.city.en : selectedLiving.city.ru
                const homeName = en ? homeLiving.city.en : homeLiving.city.ru
                return en ? (
                  <>
                    {selName} is <b>{mult}× {pricier ? 'pricier' : 'cheaper'}</b> than {homeName}: to match what{' '}
                    <span className="mono">{formatMoney(incomeUsd, currency, rates)}</span> buys in {homeName}, you’d need{' '}
                    <strong className="mono">{formatMoney(eqUsd, currency, rates)}</strong>/mo here.
                  </>
                ) : (
                  <>
                    {selName} в <b>{mult}× {pricier ? 'дороже' : 'дешевле'}</b> ({homeName}): чтобы жить на том же уровне, что дают{' '}
                    <span className="mono">{formatMoney(incomeUsd, currency, rates)}</span> в городе {homeName}, здесь нужно{' '}
                    <strong className="mono">{formatMoney(eqUsd, currency, rates)}</strong>/мес.
                  </>
                )
              })()}
            </p>
          )}

          {compareId && (isTourism ? compareTrip : compareLiving) ? (
            <div className="sheet-compare">
              <div className="sc-head">
                <span>{en ? 'Compare with' : 'Сравнить с'}</span>
                <select
                  aria-label={en ? 'Compare with city' : 'Сравнить с городом'}
                  value={compareId}
                  onChange={(e) => setCompareId(e.target.value)}
                >
                  {CITIES.filter((c) => c.id !== selectedId).map((c) => (
                    <option key={c.id} value={c.id}>
                      {en ? c.en : c.ru}
                    </option>
                  ))}
                </select>
              </div>

              {isTourism && compareTrip ? (
                <div className="sc-grid">
                  <div className="sc-row sc-hdr">
                    <span />
                    <b>{en ? selectedTrip.city.en : selectedTrip.city.ru}</b>
                    <b>{en ? compareTrip.city.en : compareTrip.city.ru}</b>
                  </div>
                  <div className="sc-row">
                    <span>{en ? `Trip (${tripDays}d)` : `Поездка (${tripDays} дн)`}</span>
                    <span className="mono">{formatMoney(selectedTrip.totalUsd, currency, rates)}</span>
                    <span className="mono">{formatMoney(compareTrip.totalUsd, currency, rates)}</span>
                  </div>
                  <div className="sc-row">
                    <span>{en ? 'Flight' : 'Перелёт'}</span>
                    <span className="mono">{formatMoney(selectedTrip.flightUsd, currency, rates)}</span>
                    <span className="mono">{formatMoney(compareTrip.flightUsd, currency, rates)}</span>
                  </div>
                  <div className="sc-row">
                    <span>{en ? 'Hotel/night' : 'Отель / ночь'}</span>
                    <span className="mono">{formatMoney(selectedTrip.hotelNightUsd, currency, rates)}</span>
                    <span className="mono">{formatMoney(compareTrip.hotelNightUsd, currency, rates)}</span>
                  </div>
                  <div className="sc-row">
                    <span>{en ? 'Per day' : 'День на месте'}</span>
                    <span className="mono">{formatMoney(selectedTrip.dailyGroundUsd, currency, rates)}</span>
                    <span className="mono">{formatMoney(compareTrip.dailyGroundUsd, currency, rates)}</span>
                  </div>
                  <div className="sc-row">
                    <span>{en ? 'Sunny days' : 'Солнце'}</span>
                    <span className="mono">{selectedTrip.city.sunDays}d</span>
                    <span className="mono">{compareTrip.city.sunDays}d</span>
                  </div>
                </div>
              ) : (
                compareLiving && (
                  <div className="sc-grid">
                    <div className="sc-row sc-hdr">
                      <span />
                      <b>{en ? selectedLiving.city.en : selectedLiving.city.ru}</b>
                      <b>{en ? compareLiving.city.en : compareLiving.city.ru}</b>
                    </div>
                    <div className="sc-row">
                      <span>{en ? 'Living/mo' : 'Траты / мес'}</span>
                      <span className="mono">{formatMoney(selectedLiving.totalUsd, currency, rates)}</span>
                      <span className="mono">{formatMoney(compareLiving.totalUsd, currency, rates)}</span>
                    </div>
                    <div className="sc-row">
                      <span>{en ? '1BR Rent' : 'Аренда'}</span>
                      <span className="mono">{formatMoney(selectedLiving.rentUsd, currency, rates)}</span>
                      <span className="mono">{formatMoney(compareLiving.rentUsd, currency, rates)}</span>
                    </div>
                    <div className="sc-row">
                      <span>{en ? 'Leftover' : 'Остаток'}</span>
                      <span className="mono" style={{ color: TIER_COLOR[selectedLiving.tier] }}>
                        {formatMoney(selectedLiving.surplusUsd, currency, rates, true)}
                      </span>
                      <span className="mono" style={{ color: TIER_COLOR[compareLiving.tier] }}>
                        {formatMoney(compareLiving.surplusUsd, currency, rates, true)}
                      </span>
                    </div>
                    <div className="sc-row">
                      <span>{en ? 'Sunny days' : 'Солнце'}</span>
                      <span className="mono">{selectedLiving.city.sunDays}d</span>
                      <span className="mono">{compareLiving.city.sunDays}d</span>
                    </div>
                    <div className="sc-row">
                      <span>{en ? 'Safety' : 'Безопасность'}</span>
                      <span className="mono">{selectedLiving.city.safety}/100</span>
                      <span className="mono">{compareLiving.city.safety}/100</span>
                    </div>
                  </div>
                )
              )}
            </div>
          ) : (
            <>
              <div className="cost-rows">
                {activeParts.map((part) => (
                  <div key={part.label} className="cost-row">
                    <span>{part.label}</span>
                    <strong className="mono">{formatMoney(part.usd, currency, rates)}</strong>
                  </div>
                ))}
              </div>

              {reality && (
                <div className="reality-box">
                  <span className="reality-title">
                    <Info size={13} />
                    {en ? 'Local reality' : 'Нюансы на месте'}
                  </span>
                  <p>{en ? reality.en : reality.ru}</p>
                </div>
              )}

              <div className="micro-facts mono">
                <div>
                  <span>{en ? 'Coffee' : 'Кофе'}</span>
                  <b>{formatUnitPrice(activeSelected.city.coffee, currency, rates)}</b>
                </div>
                <div>
                  <span>{en ? 'Lunch' : 'Обед'}</span>
                  <b>{formatUnitPrice(activeSelected.city.meal, currency, rates)}</b>
                </div>
                <div>
                  <span>{en ? 'Sun / yr' : 'Солнце'}</span>
                  <b>{activeSelected.city.sunDays}d</b>
                </div>
                <div>
                  <span>{en ? 'Safety' : 'Безоп.'}</span>
                  <b>{activeSelected.city.safety}/100</b>
                </div>
              </div>
            </>
          )}

          <button type="button" className="sheet-cta" onClick={() => setShowShare(true)}>
            <Share2 size={15} />
            {en ? 'Create Stories poster' : 'Сделать постер для Stories'}
          </button>

          <button type="button" className="source-foot-link" onClick={() => setShowSources(true)}>
            <Info size={12} />
            <span>
              {en
                ? 'Sources: Numbeo / Expatistan medians · Live FX & Open-Meteo'
                : 'Источники: медианы Numbeo / Expatistan · живые курсы и Open-Meteo'}
            </span>
          </button>
        </div>
      </aside>

      {showShare && (
        <StoryCardModal
          evaluations={activeEvaluations}
          selected={activeSelected}
          home={activeHome}
          incomeUsd={activeBudgetUsd}
          currency={currency}
          rates={rates}
          mode={isTourism ? tripStyle : mode}
          appMode={appMode}
          tripDays={tripDays}
          en={en}
          onClose={() => setShowShare(false)}
        />
      )}

      {showSources && (
        <SourcesModal rates={rates} en={en} onClose={() => setShowSources(false)} />
      )}
    </div>
  )
}
