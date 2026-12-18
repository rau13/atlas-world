'use client'

import { useMemo, useState } from 'react'
import { geoCircle, geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import worldAtlas from 'world-atlas/countries-110m.json'
import type { City } from '../data/cities'
import type { CurrencyCode, RatesMap, Tier } from '../lib/finance'
import { formatMoney, nightCenter } from '../lib/finance'

export interface MapPoint {
  city: City
  totalUsd: number
  surplusUsd: number
  tier: Tier
}

export type MapFocus = 'world' | 'europe' | 'asia' | 'americas'

const VIEWBOX_BY_FOCUS: Record<MapFocus, string> = {
  world: '10 24 940 436',
  europe: '388 48 242 166',
  asia: '555 72 345 250',
  americas: '62 58 352 348',
}

/** Crisp Apple/Flighty semantic status colors */
export const TIER_COLOR: Record<Tier, string> = {
  abundant: '#0E9F6E',
  comfortable: '#2563EB',
  tight: '#D97706',
  deficit: '#DC2626',
}

/** Non-overlapping global anchor cities that show compact pills at world zoom */
const WORLD_ANCHORS = new Set([
  'almaty',
  'tokyo',
  'new-york',
  'dubai',
  'bali',
  'sydney',
  'cape-town',
  'rio',
  'london',
])

interface WorldMapProps {
  evaluations: MapPoint[]
  visibleIds: Set<string>
  selectedId: string
  homeId: string
  focus: MapFocus
  currency: CurrencyCode
  rates: RatesMap
  now: Date | null
  en: boolean
  isTourism?: boolean
  onSelect: (id: string) => void
}

function compactSurplus(usd: number, currency: CurrencyCode, rates: RatesMap): string {
  const val = usd * rates[currency]
  const sign = val < 0 ? '−' : '+'
  const abs = Math.abs(val)
  const sym = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'KZT' ? '₸' : '₽'
  let num: string
  if (abs >= 1_000_000) num = `${(abs / 1_000_000).toFixed(1)}M`
  else if (abs >= 10_000) num = `${Math.round(abs / 1000)}k`
  else num = Math.round(abs).toLocaleString('ru-RU')
  return currency === 'USD' || currency === 'EUR' ? `${sign}${sym}${num}` : `${sign}${num}${sym}`
}

export default function WorldMap({
  evaluations,
  visibleIds,
  selectedId,
  homeId,
  focus,
  currency,
  rates,
  now,
  en,
  isTourism = false,
  onSelect,
}: WorldMapProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  const { countries, graticulePath, projection, pathGen } = useMemo(() => {
    const proj = geoNaturalEarth1().scale(182).translate([476, 266])
    const pg = geoPath(proj)
    const topo = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>
    const fc = feature(topo, topo.objects.countries)
    const land = fc.features.filter((f) => String(f.id) !== '010')
    return {
      countries: land,
      graticulePath: pg(geoGraticule10()) || '',
      projection: proj,
      pathGen: pg,
    }
  }, [])

  const nightPath = useMemo(() => {
    if (!now) return ''
    const circle = geoCircle().center(nightCenter(now)).radius(90)()
    return pathGen(circle) || ''
  }, [now, pathGen])

  const homeEval = evaluations.find((e) => e.city.id === homeId)
  const selectedEval = evaluations.find((e) => e.city.id === selectedId)
  const hoveredEval = hoveredId ? evaluations.find((e) => e.city.id === hoveredId) : null

  const flightArcPath = useMemo(() => {
    if (!homeEval || !selectedEval || homeEval.city.id === selectedEval.city.id) return ''
    return (
      pathGen({
        type: 'LineString',
        coordinates: [
          [homeEval.city.lng, homeEval.city.lat],
          [selectedEval.city.lng, selectedEval.city.lat],
        ],
      }) || ''
    )
  }, [homeEval, selectedEval, pathGen])

  const pinScale = focus === 'world' ? 1 : focus === 'europe' ? 0.44 : 0.62

  const sortedPins = useMemo(() => {
    const rank = (id: string) =>
      id === hoveredId ? 3 : id === selectedId ? 2 : id === homeId ? 1 : 0
    return [...evaluations].sort((a, b) => rank(a.city.id) - rank(b.city.id))
  }, [evaluations, selectedId, homeId, hoveredId])

  return (
    <div className="spatial-map">
      <svg
        className="spatial-svg"
        viewBox={VIEWBOX_BY_FOCUS[focus]}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={en ? 'Interactive world purchasing power map' : 'Интерактивная карта уровня жизни по миру'}
      >
        <path d={graticulePath} className="sp-graticule" />

        <g className="sp-land">
          {countries.map((geo, idx) => (
            <path key={String(geo.id ?? idx)} d={pathGen(geo) || ''} />
          ))}
        </g>

        {nightPath && <path d={nightPath} className="sp-night" />}

        {flightArcPath && (
          <g className="sp-arc">
            <path d={flightArcPath} className="sp-arc-glow" strokeWidth={4 * pinScale} />
            <path
              d={flightArcPath}
              className="sp-arc-dash"
              strokeWidth={1.8 * pinScale}
              strokeDasharray={`${5 * pinScale} ${4 * pinScale}`}
            />
          </g>
        )}

        <g className="sp-pins">
          {sortedPins.map((ev) => {
            const coords = projection([ev.city.lng, ev.city.lat])
            if (!coords) return null
            const [x, y] = coords
            const isSelected = ev.city.id === selectedId
            const isHovered = ev.city.id === hoveredId
            const isHome = ev.city.id === homeId
            const isVisible = visibleIds.has(ev.city.id)
            const color = TIER_COLOR[ev.tier]
            const cityName = en ? ev.city.en : ev.city.ru
            const showPill =
              isVisible &&
              (isSelected || isHovered || (focus === 'world' && WORLD_ANCHORS.has(ev.city.id)))
            const pillText = isSelected || isHovered
              ? `${cityName}  ${compactSurplus(ev.surplusUsd, currency, rates)}`
              : cityName
            const pillW = (pillText.length * 5.8 + 18) * pinScale
            const pillH = (isSelected || isHovered ? 20 : 16.5) * pinScale

            return (
              <g
                key={ev.city.id}
                transform={`translate(${x}, ${y})`}
                className={`sp-pin ${isSelected ? 'selected' : ''} ${!isVisible ? 'dimmed' : ''}`}
                role="button"
                tabIndex={0}
                aria-label={`${cityName} ${formatMoney(ev.surplusUsd, currency, rates, true)}`}
                onClick={() => onSelect(ev.city.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(ev.city.id)
                  }
                }}
                onMouseEnter={() => setHoveredId(ev.city.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === ev.city.id ? null : prev))}
                style={{ cursor: 'pointer' }}
              >
                {isSelected && (
                  <circle r={13 * pinScale} fill={color} opacity={0.22} className="sp-pulse" />
                )}
                {isHome && !isSelected && (
                  <circle
                    r={8 * pinScale}
                    fill="none"
                    stroke="var(--ink)"
                    strokeWidth={1.3 * pinScale}
                    opacity={0.5}
                  />
                )}
                <circle
                  r={(isSelected ? 5.8 : isHovered ? 5.2 : 4.1) * pinScale}
                  fill={color}
                  stroke="var(--pin-ring)"
                  strokeWidth={1.7 * pinScale}
                />

                {showPill && (
                  <g transform={`translate(0, ${-(pillH + 7 * pinScale)})`}>
                    <rect
                      x={-pillW / 2}
                      y={0}
                      width={pillW}
                      height={pillH}
                      rx={pillH / 2}
                      fill={isSelected ? color : 'var(--pill-bg)'}
                      stroke={isSelected ? color : 'var(--pill-stroke)'}
                      strokeWidth={1 * pinScale}
                      className="sp-pill-bg"
                    />
                    <text
                      x={0}
                      y={pillH * 0.68}
                      textAnchor="middle"
                      fontSize={(isSelected || isHovered ? 10 : 8.8) * pinScale}
                      fill={isSelected ? '#ffffff' : 'var(--pill-ink)'}
                      className="sp-pill-text"
                    >
                      {pillText}
                    </text>
                  </g>
                )}
              </g>
            )
          })}
        </g>
      </svg>

      {hoveredEval && hoveredEval.city.id !== selectedId && (
        <div className="sp-hover-bar" aria-hidden>
          <span className="dot" style={{ background: TIER_COLOR[hoveredEval.tier] }} />
          <b>{en ? hoveredEval.city.en : hoveredEval.city.ru}</b>
          <span className="muted">
            {isTourism ? (en ? 'Trip' : 'Поездка') : en ? 'Total' : 'Жизнь'}:{' '}
            {formatMoney(hoveredEval.totalUsd, currency, rates)}
          </span>
          <span className="mono" style={{ color: TIER_COLOR[hoveredEval.tier] }}>
            {formatMoney(hoveredEval.surplusUsd, currency, rates, true)}
          </span>
        </div>
      )}
    </div>
  )
}
