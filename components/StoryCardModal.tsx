'use client'

import { useState } from 'react'
import { geoCircle, geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import worldAtlas from 'world-atlas/countries-110m.json'
import { Check, Copy, Download, Eye, EyeOff, Share2, X } from 'lucide-react'
import type { AppMode, CurrencyCode, LifestyleMode, RatesMap, TripDays } from '../lib/finance'
import { formatMoney, nightCenter } from '../lib/finance'
import { MapPoint, TIER_COLOR } from './WorldMap'

interface StoryCardModalProps {
  evaluations: (MapPoint & { surplusRatio: number })[]
  selected: MapPoint
  home: MapPoint
  incomeUsd: number
  currency: CurrencyCode
  rates: RatesMap
  mode: LifestyleMode
  appMode: AppMode
  tripDays: TripDays
  en: boolean
  onClose: () => void
}

export default function StoryCardModal({
  evaluations,
  selected,
  home,
  incomeUsd,
  currency,
  rates,
  mode,
  appMode,
  tripDays,
  en,
  onClose,
}: StoryCardModalProps) {
  const [hideSalary, setHideSalary] = useState(true)
  const [paperStyle, setPaperStyle] = useState<'vellum' | 'nocturne'>('vellum')
  const [copied, setCopied] = useState(false)

  const comfortableCount = evaluations.filter(
    (e) => e.tier === 'abundant' || e.tier === 'comfortable'
  ).length
  const topCities = [...evaluations].sort((a, b) => b.surplusUsd - a.surplusUsd).slice(0, 3)
  const toughest = [...evaluations].sort((a, b) => a.surplusUsd - b.surplusUsd)[0]

  async function copyShareUrl() {
    const url = new URL(window.location.href)
    if (hideSalary) {
      url.searchParams.delete('inc')
    } else {
      url.searchParams.set('inc', String(Math.round(incomeUsd)))
    }
    url.searchParams.set('cur', currency)
    url.searchParams.set('home', home.city.id)
    url.searchParams.set('city', selected.city.id)
    url.searchParams.set('style', mode)

    try {
      await navigator.clipboard.writeText(url.toString())
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      window.prompt('URL', url.toString())
    }
  }

  function downloadPoster(width: number, height: number) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    const isLight = paperStyle === 'vellum'

    const bg = isLight ? '#F3EFE6' : '#111110'
    const ink = isLight ? '#141311' : '#ECE7DC'
    const muted = isLight ? '#6B655B' : '#908A7E'
    const hairline = isLight ? 'rgba(20,19,17,0.16)' : 'rgba(236,231,220,0.15)'
    const ocean = isLight ? '#EAE4D7' : '#181715'
    const land = isLight ? '#DCD5C4' : '#262421'
    const nightShade = isLight ? 'rgba(20,19,17,0.08)' : 'rgba(0,0,0,0.34)'

    ctx.fillStyle = bg
    ctx.fillRect(0, 0, width, height)

    const pad = Math.round(width * 0.072)
    const contentW = width - pad * 2

    // Editorial Masthead
    const topY = Math.round(height * 0.06)
    ctx.fillStyle = ink
    ctx.font = `700 ${Math.round(width * 0.024)}px "JetBrains Mono", monospace`
    ctx.fillText('ATLAS', pad, topY)

    ctx.fillStyle = muted
    ctx.font = `500 ${Math.round(width * 0.02)}px "JetBrains Mono", monospace`
    const subMast =
      appMode === 'tourism'
        ? en
          ? `VACATION RADAR · ${tripDays} DAYS`
          : `ТУРИЗМ · ${tripDays} ДНЕЙ`
        : en
          ? 'GLOBAL PURCHASING POWER'
          : 'КОМПАС УРОВНЯ ЖИЗНИ'
    ctx.fillText(subMast, width - pad - ctx.measureText(subMast).width, topY)

    // Hairline
    ctx.strokeStyle = hairline
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(pad, topY + 24)
    ctx.lineTo(width - pad, topY + 24)
    ctx.stroke()

    // Large Editorial Serif Headline
    ctx.fillStyle = ink
    ctx.font = `italic 400 ${Math.round(width * 0.095)}px "Source Serif 4 Variable", Georgia, serif`
    const headlineMain = hideSalary
      ? `${comfortableCount} ${en ? 'of' : 'из'} ${evaluations.length}`
      : formatMoney(incomeUsd, currency, rates)
    ctx.fillText(headlineMain, pad, Math.round(height * 0.165))

    ctx.fillStyle = muted
    ctx.font = `400 ${Math.round(width * 0.044)}px "Source Serif 4 Variable", Georgia, serif`
    const headlineSub =
      appMode === 'tourism'
        ? hideSalary
          ? en
            ? `destinations open for a ${tripDays}-day trip`
            : `направлений по бюджету на ${tripDays} дн.`
          : en
            ? `covers ${comfortableCount} of ${evaluations.length} trips (${tripDays}d)`
            : `хватает на ${comfortableCount} из ${evaluations.length} поездок (${tripDays} дн.)`
        : hideSalary
          ? en
            ? 'world cities open to my monthly budget'
            : 'городов мира открыты на мой доход'
          : en
            ? `comfortable in ${comfortableCount} of ${evaluations.length} world cities`
            : `комфортно в ${comfortableCount} из ${evaluations.length} городов мира`
    ctx.fillText(headlineSub, pad, Math.round(height * 0.21))

    // Archival Framed World Map
    const mapY = Math.round(height * 0.245)
    const mapH = Math.round(height * (height > 1500 ? 0.34 : 0.36))

    ctx.fillStyle = ocean
    ctx.fillRect(pad, mapY, contentW, mapH)
    ctx.strokeStyle = hairline
    ctx.lineWidth = 2
    ctx.strokeRect(pad, mapY, contentW, mapH)

    const proj = geoNaturalEarth1()
      .scale(contentW * 0.19)
      .translate([pad + contentW / 2, mapY + mapH * 0.56])
    const pg = geoPath(proj, ctx)
    const topo = worldAtlas as unknown as Topology<{ countries: GeometryCollection }>
    const fc = feature(topo, topo.objects.countries)

    ctx.save()
    ctx.beginPath()
    ctx.rect(pad, mapY, contentW, mapH)
    ctx.clip()

    ctx.fillStyle = land
    ctx.strokeStyle = ocean
    ctx.lineWidth = 0.8
    for (const geo of fc.features) {
      if (String(geo.id) === '010') continue
      ctx.beginPath()
      pg(geo)
      ctx.fill()
      ctx.stroke()
    }

    // Live night hemisphere
    const night = geoCircle().center(nightCenter(new Date())).radius(90)()
    ctx.beginPath()
    pg(night)
    ctx.fillStyle = nightShade
    ctx.fill()

    // Flight arc
    if (home.city.id !== selected.city.id) {
      ctx.beginPath()
      pg({
        type: 'LineString',
        coordinates: [
          [home.city.lng, home.city.lat],
          [selected.city.lng, selected.city.lat],
        ],
      })
      ctx.strokeStyle = ink
      ctx.lineWidth = 2
      ctx.setLineDash([8, 6])
      ctx.stroke()
      ctx.setLineDash([])
    }

    for (const ev of evaluations) {
      const pt = proj([ev.city.lng, ev.city.lat])
      if (!pt) continue
      const isSel = ev.city.id === selected.city.id
      ctx.beginPath()
      ctx.arc(pt[0], pt[1], isSel ? 9 : 5.2, 0, Math.PI * 2)
      ctx.fillStyle = TIER_COLOR[ev.tier]
      ctx.fill()
      ctx.strokeStyle = bg
      ctx.lineWidth = 2
      ctx.stroke()
    }
    ctx.restore()

    // Editorial Ledger Table
    const tableY = mapY + mapH + Math.round(height * 0.048)
    ctx.fillStyle = muted
    ctx.font = `600 ${Math.round(width * 0.02)}px "JetBrains Mono", monospace`
    ctx.fillText(en ? 'HIGHEST MONTHLY BUFFER' : 'ЛУЧШИЙ СВОБОДНЫЙ ОСТАТОК', pad, tableY)

    topCities.forEach((ev, idx) => {
      const rowY = tableY + Math.round(height * (0.048 + idx * 0.062))

      ctx.strokeStyle = hairline
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(pad, rowY + 22)
      ctx.lineTo(width - pad, rowY + 22)
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(pad + 10, rowY - 8, 7, 0, Math.PI * 2)
      ctx.fillStyle = TIER_COLOR[ev.tier]
      ctx.fill()

      ctx.fillStyle = ink
      ctx.font = `500 ${Math.round(width * 0.038)}px "Source Serif 4 Variable", Georgia, serif`
      ctx.fillText(en ? ev.city.en : ev.city.ru, pad + 32, rowY + 2)

      const valText = hideSalary
        ? `+${Math.max(0, Math.round(ev.surplusRatio * 100))}%`
        : appMode === 'tourism'
          ? `${formatMoney(ev.totalUsd, currency, rates)}`
          : `${formatMoney(ev.surplusUsd, currency, rates, true)}${en ? '/mo' : '/мес'}`
      ctx.fillStyle = TIER_COLOR[ev.tier]
      ctx.font = `600 ${Math.round(width * 0.028)}px "JetBrains Mono", monospace`
      ctx.fillText(valText, width - pad - ctx.measureText(valText).width, rowY)
    })

    // Contrast city note
    const toughY = tableY + Math.round(height * 0.255)
    ctx.fillStyle = TIER_COLOR.deficit
    ctx.font = `italic 400 ${Math.round(width * 0.036)}px "Source Serif 4 Variable", Georgia, serif`
    const toughName = en ? toughest.city.en : toughest.city.ru
    const toughLine =
      toughest.surplusUsd < 0
        ? en
          ? `Out of reach: ${toughName}`
          : `Не хватает на жизнь: ${toughName}`
        : en
          ? `Even ${toughName} stays in the green`
          : `Хватает даже на ${toughName}`
    ctx.fillText(toughLine, pad, toughY)

    // Bottom stamp
    ctx.strokeStyle = hairline
    ctx.beginPath()
    ctx.moveTo(pad, height - Math.round(height * 0.075))
    ctx.lineTo(width - pad, height - Math.round(height * 0.075))
    ctx.stroke()

    ctx.fillStyle = muted
    ctx.font = `500 ${Math.round(width * 0.02)}px "JetBrains Mono", monospace`
    ctx.fillText(
      en ? '50 CITIES · CHECK YOUR OWN MAP' : '50 ГОРОДОВ · ПРОВЕРЬ СВОЮ КАРТУ',
      pad,
      height - Math.round(height * 0.042)
    )

    const a = document.createElement('a')
    a.download = `atlas-${paperStyle}-${selected.city.id}-${width}x${height}.png`
    a.href = canvas.toDataURL('image/png')
    a.click()
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={en ? 'Stories poster export' : 'Постер для Stories'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="mono-label">EXPORT · 1080×1920</span>
            <h3>{en ? 'Stories Poster' : 'Постер для Stories'}</h3>
          </div>
          <button type="button" className="text-btn" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-options">
          <div className="paper-switch" role="group" aria-label="Poster paper">
            <button
              type="button"
              className={paperStyle === 'vellum' ? 'active' : ''}
              onClick={() => setPaperStyle('vellum')}
            >
              {en ? 'Vellum paper' : 'Бумага'}
            </button>
            <button
              type="button"
              className={paperStyle === 'nocturne' ? 'active' : ''}
              onClick={() => setPaperStyle('nocturne')}
            >
              {en ? 'Nocturne ink' : 'Ночь'}
            </button>
          </div>

          <label className="privacy-row">
            <input
              type="checkbox"
              checked={hideSalary}
              onChange={(e) => setHideSalary(e.target.checked)}
            />
            {hideSalary ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>
              {en ? 'Hide exact income' : 'Скрыть точную сумму'}
            </span>
          </label>
        </div>

        <div className={`poster-specimen ${paperStyle}`}>
          <div className="specimen-top mono">
            <span>ATLAS</span>
            <span>{comfortableCount} / 50</span>
          </div>
          <div className="specimen-title">
            {hideSalary ? (
              <>
                <em>
                  {comfortableCount} {en ? 'of' : 'из'} 50
                </em>{' '}
                {appMode === 'tourism'
                  ? en
                    ? `trips (${tripDays}d) open`
                    : `поездок (${tripDays} дн.)`
                  : en
                    ? 'cities open'
                    : 'городов открыты'}
              </>
            ) : (
              <>
                <em>{formatMoney(incomeUsd, currency, rates)}</em> → {comfortableCount}/50
              </>
            )}
          </div>
          <div className="specimen-list">
            {topCities.map((ev) => (
              <div key={ev.city.id} className="specimen-row">
                <span>
                  <i className="dot" style={{ background: TIER_COLOR[ev.tier] }} />
                  {en ? ev.city.en : ev.city.ru}
                </span>
                <span className="mono" style={{ color: TIER_COLOR[ev.tier] }}>
                  {hideSalary
                    ? `+${Math.max(0, Math.round(ev.surplusRatio * 100))}%`
                    : formatMoney(ev.surplusUsd, currency, rates, true)}
                </span>
              </div>
            ))}
          </div>
          <div className="specimen-foot">
            {en ? 'Out of reach: ' : 'Сложнее всего: '}
            <em>{en ? toughest.city.en : toughest.city.ru}</em>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="ink-btn" onClick={() => downloadPoster(1080, 1920)}>
            <Download size={15} />
            {en ? 'Download Stories · 1080×1920' : 'Скачать для Stories · 1080×1920'}
          </button>
          <div className="modal-sub-actions">
            <button type="button" className="outline-btn" onClick={() => downloadPoster(1080, 1350)}>
              <Download size={14} /> 1080×1350
            </button>
            <button type="button" className="outline-btn" onClick={() => void copyShareUrl()}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? (en ? 'Copied' : 'Скопировано') : en ? 'Copy link' : 'Ссылка'}
            </button>
            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <button
                type="button"
                className="outline-btn"
                onClick={() =>
                  void navigator
                    .share({
                      title: 'ATLAS',
                      text: en
                        ? `${comfortableCount} of 50 world cities open to my budget`
                        : `На мой доход открыты ${comfortableCount} из 50 городов мира`,
                      url: window.location.href,
                    })
                    .catch(() => {})
                }
              >
                <Share2 size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
