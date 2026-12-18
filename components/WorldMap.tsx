'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { geoCircle, geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import worldAtlas from 'world-atlas/countries-110m.json'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import type { City } from '../data/cities'
import type { CurrencyCode, RatesMap, Tier } from '../lib/finance'
import { formatMoney, nightCenter } from '../lib/finance'

export type MapFocus = 'world' | 'europe' | 'asia' | 'americas'

export interface MapPoint {
  city: City
  totalUsd: number
  surplusUsd: number
  tier: Tier
}

type Box = [number, number, number, number]

const BASE_BOX: Record<MapFocus, Box> = {
  world: [10, 24, 940, 436],
  europe: [388, 48, 242, 166],
  asia: [555, 72, 345, 250],
  americas: [62, 58, 352, 348],
}

export const TIER_COLOR: Record<Tier, string> = {
  abundant: '#0E9F6E',
  comfortable: '#2563EB',
  tight: '#D97706',
  deficit: '#DC2626',
}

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
  const [isMobile, setIsMobile] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const svgRef = useRef<SVGSVGElement | null>(null)
  const dragRef = useRef<{
    active: boolean
    moved: boolean
    startX: number
    startY: number
    origPanX: number
    origPanY: number
  }>({ active: false, moved: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 })
  const pinchRef = useRef<{ dist: number; startZoom: number } | null>(null)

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

  // Detect mobile viewport so the map fills the screen cleanly with comfortable tap size
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 760px)')
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  // Center smoothly on the selected city on mobile when picking a city or resetting focus
  useEffect(() => {
    if (!isMobile) {
      setZoom(1)
      setPan({ x: 0, y: 0 })
      return
    }
    if (focus !== 'world') {
      setZoom(1)
      setPan({ x: 0, y: 0 })
      return
    }
    const sel = evaluations.find((e) => e.city.id === selectedId)
    const pt = sel ? projection([sel.city.lng, sel.city.lat]) : null
    const [bx, by, bw, bh] = BASE_BOX.world
    const centerX = bx + bw / 2
    const centerY = by + bh / 2
    setZoom(1.45)
    if (pt) {
      setPan({ x: centerX - pt[0], y: centerY - pt[1] })
    } else {
      setPan({ x: 0, y: 0 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, isMobile])

  // On mobile world view, gently pan to newly selected city if chosen from quick strip / list
  useEffect(() => {
    if (!isMobile || focus !== 'world') return
    const sel = evaluations.find((e) => e.city.id === selectedId)
    const pt = sel ? projection([sel.city.lng, sel.city.lat]) : null
    if (!pt) return
    const [bx, by, bw, bh] = BASE_BOX.world
    setPan({ x: bx + bw / 2 - pt[0], y: by + bh / 2 - pt[1] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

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

  const [bx, by, bw, bh] = BASE_BOX[focus]
  const vw = bw / zoom
  const vh = bh / zoom
  const maxPanX = bw * 0.48
  const maxPanY = bh * 0.42
  const clampedPanX = Math.max(-maxPanX, Math.min(maxPanX, pan.x))
  const clampedPanY = Math.max(-maxPanY, Math.min(maxPanY, pan.y))
  const vx = bx + (bw - vw) / 2 - clampedPanX
  const vy = by + (bh - vh) / 2 - clampedPanY
  const viewBoxStr = `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`

  const basePinScale = focus === 'world' ? (isMobile ? 0.92 : 1) : focus === 'europe' ? 0.42 : 0.58
  const pinScale = basePinScale / Math.pow(zoom, 0.72)

  function adjustZoom(factor: number) {
    setZoom((z) => {
      const next = Math.max(1, Math.min(6, Number((z * factor).toFixed(2))))
      if (next === 1 && !isMobile) setPan({ x: 0, y: 0 })
      return next
    })
  }

  function resetView() {
    setZoom(isMobile && focus === 'world' ? 1.45 : 1)
    setPan({ x: 0, y: 0 })
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origPanX: clampedPanX,
      origPanY: clampedPanY,
    }
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragRef.current.active || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const dxPx = e.clientX - dragRef.current.startX
    const dyPx = e.clientY - dragRef.current.startY
    if (Math.hypot(dxPx, dyPx) > 6) dragRef.current.moved = true
    // Account for preserveAspectRatio="xMidYMid slice" on mobile vs "meet" on desktop
    const unitsPerPx = isMobile
      ? Math.min(vw / rect.width, vh / rect.height)
      : Math.max(vw / rect.width, vh / rect.height)
    setPan({
      x: dragRef.current.origPanX + dxPx * unitsPerPx,
      y: dragRef.current.origPanY + dyPx * unitsPerPx,
    })
  }

  function handlePointerUp() {
    dragRef.current.active = false
  }

  function handleTouchStart(e: React.TouchEvent<SVGSVGElement>) {
    if (e.touches.length === 2) {
      dragRef.current.active = false
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      pinchRef.current = { dist: Math.hypot(dx, dy), startZoom: zoom }
    }
  }

  function handleTouchMove(e: React.TouchEvent<SVGSVGElement>) {
    if (e.touches.length === 2 && pinchRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      const curDist = Math.hypot(dx, dy)
      if (pinchRef.current.dist > 10) {
        const next = Math.max(
          1,
          Math.min(6, pinchRef.current.startZoom * (curDist / pinchRef.current.dist))
        )
        setZoom(next)
      }
    }
  }

  function handleTouchEnd() {
    pinchRef.current = null
  }

  const sortedPins = useMemo(() => {
    const rank = (id: string) =>
      id === hoveredId ? 3 : id === selectedId ? 2 : id === homeId ? 1 : 0
    return [...evaluations].sort((a, b) => rank(a.city.id) - rank(b.city.id))
  }, [evaluations, selectedId, homeId, hoveredId])

  return (
    <div className="spatial-map is-pannable">
      <svg
        ref={svgRef}
        className="spatial-svg"
        viewBox={viewBoxStr}
        preserveAspectRatio={isMobile ? 'xMidYMid slice' : 'xMidYMid meet'}
        role="img"
        aria-label={en ? 'Interactive world purchasing power map' : 'Интерактивная карта уровня жизни по миру'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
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
              (isSelected ||
                isHovered ||
                zoom >= 2 ||
                focus !== 'world' ||
                WORLD_ANCHORS.has(ev.city.id))
            const pillText =
              isSelected || isHovered
                ? `${cityName}  ${compactSurplus(ev.surplusUsd, currency, rates)}`
                : cityName
            const pillW = (pillText.length * 6.1 + 18) * pinScale
            const pillH = (isSelected || isHovered ? 22 : 17.5) * pinScale

            return (
              <g
                key={ev.city.id}
                transform={`translate(${x}, ${y})`}
                className={`sp-pin ${isSelected ? 'selected' : ''} ${!isVisible ? 'dimmed' : ''}`}
                role="button"
                tabIndex={0}
                aria-label={`${cityName} ${formatMoney(ev.surplusUsd, currency, rates, true)}`}
                onClick={() => {
                  if (dragRef.current.moved) return
                  onSelect(ev.city.id)
                }}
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
                {/* Generous invisible touch hitbox */}
                <circle r={18 * pinScale} fill="transparent" />

                {isSelected && (
                  <circle r={14 * pinScale} fill={color} opacity={0.22} className="sp-pulse" />
                )}
                {isHome && !isSelected && (
                  <circle
                    r={9.5 * pinScale}
                    fill="none"
                    stroke="var(--ink)"
                    strokeWidth={1.4 * pinScale}
                    opacity={0.55}
                  />
                )}
                <circle
                  r={(isSelected ? 6.8 : isHovered ? 5.8 : 5.1) * pinScale}
                  fill={color}
                  stroke="var(--pin-ring)"
                  strokeWidth={1.8 * pinScale}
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
                      fontSize={(isSelected || isHovered ? 10.2 : 9) * pinScale}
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

      {/* Hint badge on mobile so user immediately knows map is draggable */}
      {isMobile && (
        <div className="map-drag-hint" aria-hidden>
          {en ? 'Drag map or tap a dot' : 'Двигай карту пальцем'}
        </div>
      )}

      {/* Tactile Map Zoom Controls (+ / − / Reset) */}
      <div className="map-zoom-controls" aria-label="Map zoom">
        <button type="button" aria-label="Zoom in" onClick={() => adjustZoom(1.5)}>
          <Plus size={16} />
        </button>
        <button type="button" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => adjustZoom(1 / 1.5)}>
          <Minus size={16} />
        </button>
        <button type="button" aria-label="Reset map" onClick={resetView}>
          <RotateCcw size={14} />
        </button>
      </div>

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
