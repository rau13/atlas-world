'use client'

import { ExternalLink, X } from 'lucide-react'
import type { RatesMap } from '../lib/finance'

interface SourcesModalProps {
  rates: RatesMap
  en: boolean
  onClose: () => void
}

export default function SourcesModal({ rates, en, onClose }: SourcesModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet sources-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={en ? 'Data sources and methodology' : 'Источники данных и методология'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="mono-label">METHODOLOGY · SOURCES</span>
            <h3>{en ? 'Where the data comes from' : 'Откуда данные и как считаем'}</h3>
          </div>
          <button type="button" className="text-btn" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="sources-body">
          <div className="src-block">
            <h4>{en ? '1. Live real-time data' : '1. Живые данные в реальном времени'}</h4>
            <ul>
              <li>
                <b>{en ? 'Exchange rates:' : 'Курсы валют:'}</b>{' '}
                <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
                  Open ExchangeRate-API <ExternalLink size={11} />
                </a>{' '}
                <span className="mono">
                  ($1 = {rates.KZT} ₸ · €{rates.EUR} · {rates.RUB} ₽)
                </span>
                {' — '}
                {rates.live
                  ? en
                    ? 'live feed'
                    : 'обновлено в реальном времени'
                  : en
                    ? 'offline baseline'
                    : 'резервный курс'}
                .
              </li>
              <li>
                <b>{en ? 'Current weather:' : 'Погода сейчас:'}</b>{' '}
                <a href="https://open-meteo.com" target="_blank" rel="noreferrer">
                  Open-Meteo API <ExternalLink size={11} />
                </a>{' '}
                {en
                  ? '(temperature, wind, sky condition by city coordinates).'
                  : '(температура, ветер, облачность по координатам города).'}
              </li>
              <li>
                <b>{en ? 'Map & flight arcs:' : 'Карта и перелёты:'}</b>{' '}
                <a href="https://www.naturalearthdata.com" target="_blank" rel="noreferrer">
                  Natural Earth 1:110m <ExternalLink size={11} />
                </a>{' '}
                {en
                  ? '+ great-circle haversine distance (~810 km/h cruise + 30m taxi/climb) & live UTC solar terminator.'
                  : '+ ортодромия по формуле гаверсинусов (~810 км/ч + 30 мин взлёт/посадка) и астрономическая граница дня и ночи.'}
              </li>
            </ul>
          </div>

          <div className="src-block">
            <h4>{en ? '2. 50-city living cost dataset' : '2. База расходов по 50 городам'}</h4>
            <p>
              {en
                ? 'Curated 2025–2026 market-median snapshot for one adult living solo, calibrated against open benchmarks:'
                : 'Редакционный срез рыночных медиан (2025–2026) для одного взрослого человека, откалиброванный по открытым индексам:'}
            </p>
            <ul>
              <li>
                <b>{en ? 'Rent, food & transit:' : 'Аренда, еда и транспорт:'}</b>{' '}
                <a href="https://www.numbeo.com/cost-of-living/" target="_blank" rel="noreferrer">
                  Numbeo <ExternalLink size={11} />
                </a>
                ,{' '}
                <a href="https://www.expatistan.com/cost-of-living" target="_blank" rel="noreferrer">
                  Expatistan <ExternalLink size={11} />
                </a>{' '}
                {en
                  ? 'and local rental portals (Krisha.kz, Idealista, Zillow, SUUMO).'
                  : 'и локальные площадки аренды (Krisha.kz, Idealista, Zillow, SUUMO).'}
              </li>
              <li>
                <b>{en ? 'Internet speed:' : 'Скорость интернета:'}</b>{' '}
                <a href="https://www.speedtest.net/global-index" target="_blank" rel="noreferrer">
                  Speedtest Global Index <ExternalLink size={11} />
                </a>{' '}
                ({en ? 'median fixed broadband, Mbps' : 'медиана домашнего интернета, Mbps'}).
              </li>
              <li>
                <b>{en ? 'Climate & safety:' : 'Климат и безопасность:'}</b>{' '}
                {en
                  ? 'WMO / NOAA sunshine averages and Numbeo Safety Index (1–100).'
                  : 'климатические нормы WMO / NOAA (солнечные дни в году) и Numbeo Safety Index (1–100).'}
              </li>
            </ul>
          </div>

          <div className="src-block">
            <h4>{en ? '3. Calculation formulas' : '3. Формулы расчёта'}</h4>
            <ul>
              <li>
                <b>{en ? 'Lean:' : 'Эконом:'}</b>{' '}
                {en
                  ? '1BR outside center + 0.85× food + 0.85× transit + utilities + 0.55× leisure.'
                  : '1-комн. не в центре + 0.85× еда + 0.85× транспорт + коммуналка + 0.55× досуг.'}
              </li>
              <li>
                <b>{en ? 'Center:' : 'Центр:'}</b>{' '}
                {en
                  ? '1BR city center + 1.0× food, transit, utilities & leisure.'
                  : '1-комн. в центре + 1.0× еда, транспорт, коммуналка и досуг.'}
              </li>
              <li>
                <b>{en ? 'Comfort+:' : 'Комфорт+:'}</b>{' '}
                {en
                  ? '1.32× central rent + 1.4× dining + 1.45× transit/taxi + utilities + 1.75× leisure/coworking.'
                  : '1.32× аренда в центре + 1.4× еда/рестораны + 1.45× транспорт/такси + коммуналка + 1.75× досуг/коворкинг.'}
              </li>
              <li>
                <b>{en ? 'Tiers:' : 'Статусы:'}</b>{' '}
                {en
                  ? 'Abundant (≥35% income left), Comfortable (12–35%), Tight (0–12%), Deficit (<0).'
                  : 'С запасом (остаток ≥35% дохода), Норма (12–35%), Впритык (0–12%), Не хватает (<0).'}
              </li>
              <li>
                <b>{en ? 'Equivalent income:' : 'Эквивалент дохода:'}</b>{' '}
                <span className="mono">
                  {en
                    ? 'Income × (Target Cost / Home Cost)'
                    : 'Доход × (Расходы цели / Расходы базы)'}
                </span>
              </li>
              <li>
                <b>{en ? 'Tourism mode:' : 'Режим «Туризм»:'}</b>{' '}
                {en
                  ? 'Estimates round-trip economy flight from your chosen origin city by great-circle distance + hotel nights + 2 restaurant meals/coffee + daily transit/sights.'
                  : 'Ориентировочный перелёт туда-обратно из вашего города по расстоянию + отель/жильё по ночам + питание в кафе + экскурсии и транспорт на каждый день.'}
              </li>
            </ul>
            <p className="src-disclaimer">
              {en
                ? 'Note: Enter net (after-tax) monthly income. Rents reflect 6–12 month local leases (short-term Airbnb in prime tourist districts like Ipanema or Canggu typically costs 40–70% more). Income taxes, visas, and private insurance are not deducted.'
                : 'Важно: расчёт ведётся от чистого дохода «на руки». Аренда указана по долгосрочным договорам (6–12 мес.) — посуточный Airbnb в туристических кварталах (например, Ипанема в Рио или Чангу на Бали) обычно на 40–70% дороже. Налоги, визы и страховка не вычитаются.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
