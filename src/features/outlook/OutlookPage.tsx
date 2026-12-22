import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ErrorText, Loading } from '../../components/ui'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { suggestedNextCrops } from '../../lib/calc/advice'
import { todayIso } from '../../lib/calc/dates'
import {
  achievedShare, autumnBreak, ensoAnalogs, ensoPhase, ensoTilt, fanFactors, gaugeFactor, GROWING, inRand, marginGrid, monthNormals,
  priceOutlook, rainAtChances, widenRain, rainByYear, rainStats, scaleRain, seasonSoFar, tercileOdds, trackRecord, WATER_USE, cropShare, yieldScenarios,
} from '../../lib/calc/outlook'
import { dailyRain } from '../../lib/calc/rain'
import { useRain } from '../../lib/farmRecords'
import { formatDateShort, formatNumber } from '../../lib/format'
import { useI18n, type DictKey } from '../../lib/i18n'
import { useAllCropRecords, useCosts, usePlanningEstimates } from '../../lib/inventory'
import { useFarmSettings, useGroups, useOpenTasks, useSeasons, useFields } from '../../lib/queries'
import { useWeather } from '../../lib/useWeather'
import { useBudgets, usePaymentsReceived, usePredictionSnapshots } from '../../lib/budget'
import { actuals } from '../../lib/calc/budget'
import { priceRank } from '../../lib/calc/alerts'
import { supabase } from '../../lib/supabase'
import { CropMixCard, DEFAULT_ECON, FloweringCard, LivestockOutlookCard, PlantingRainCard, PriceAlertsCard, ScorecardCard, type CropEcon, type ScoreYear } from './OutlookPlanning'
import { ok, useOutlook } from '../../lib/useOutlook'
import { useLivestockCalendar } from '../livestock/LivestockCalendar'
import { ChartCard, RecordedPredictedBars, RecordedPredictedLine, ScrollingBars, type BarRow, type LineRow } from './OutlookCharts'
import { BigNumbers, ChanceLadder, FanKey, OddsBar, PriceFan, RangeKey, RangeRows, SeasonBuildUp, SeasonScene, TrackRecord, type BigNumber, type BuildUpRow, type FanRow } from './OutlookVisuals'

// World price series shown, with what they tell the farm.
const MARKETS: { key: string; label: DictKey; crop?: string; per: 't' | 'kg' }[] = [
  { key: 'rapeseedOil', label: 'ol_mkt_canola', crop: 'canola', per: 't' },
  { key: 'wheat', label: 'ol_mkt_wheat', crop: 'wheat', per: 't' },
  { key: 'maize', label: 'ol_mkt_maize', per: 't' },
  { key: 'lamb', label: 'ol_mkt_lamb', per: 'kg' },
  { key: 'beef', label: 'ol_mkt_beef', per: 'kg' },
  { key: 'dap', label: 'ol_mkt_dap', per: 't' },
  { key: 'urea', label: 'ol_mkt_urea', per: 't' },
  { key: 'potash', label: 'ol_mkt_potash', per: 't' },
  { key: 'crude', label: 'ol_mkt_crude', per: 't' },
]

// Middle month of each 3-month El Niño season (DJF of a year is centred on its January).
const ENSO_MID: Record<string, number> = { DJF: 1, JFM: 2, FMA: 3, MAM: 4, AMJ: 5, MJJ: 6, JJA: 7, JAS: 8, ASO: 9, SON: 10, OND: 11, NDJ: 12 }

export function OutlookPage() {
  const { t, w, lang } = useI18n()
  const { isOwner } = useFarm()
  const today = todayIso()
  const thisYear = Number(today.slice(0, 4))
  const [year, setYear] = useState(thisYear)
  const outlook = useOutlook()
  const rainLog = useRain()
  const records = useAllCropRecords()
  const seasons = useSeasons()
  const fields = useFields()
  const estimates = usePlanningEstimates()
  const calendar = useLivestockCalendar()
  const tasks = useOpenTasks()
  const weather = useWeather()
  const groups = useGroups()
  const settings = useFarmSettings(isOwner)
  const snapshots = usePredictionSnapshots(isOwner)
  const budgets = useBudgets(isOwner)
  const payments = usePaymentsReceived(isOwner)
  const costs = useCosts(isOwner)
  const farmId = useFarmId()
  const qc = useQueryClient()

  // Save what the tab predicts, once a month per year, so the scorecard can check it after the season.
  const snapshot = useRef<{ year: number; data: object } | null>(null)
  useEffect(() => {
    const s = snapshot.current
    if (!isOwner || !s || !snapshots.data) return
    const month = todayIso().slice(0, 7)
    if (snapshots.data.some((x) => x.year === s.year && x.made_month === month)) return
    supabase.from('prediction_snapshots').upsert({ farm_id: farmId, year: s.year, made_month: month, data: s.data as never }, { ignoreDuplicates: true })
      .then(({ error }) => { if (!error) qc.invalidateQueries({ queryKey: ['prediction_snapshots'] }) })
  })

  if (outlook.isLoading) return <div className="page stack"><h1>🔮 {t('ol_title')}</h1><p className="muted">{t('ol_loading')}</p><Loading /></div>
  const climate = ok(outlook.data?.climate)
  const enso = ok(outlook.data?.enso)
  const markets = ok(outlook.data?.markets)
  const R = (n: number) => `R${formatNumber(Math.round(n), 0, lang)}`
  // Short labels for chart scales: R24k, R1,2m.
  const Rk = (n: number) => (Math.abs(n) >= 1_000_000 ? `R${formatNumber(n / 1_000_000, 1, lang)}m` : Math.abs(n) >= 1000 ? `R${formatNumber(n / 1000, Math.abs(n) >= 10_000 ? 0 : 1, lang)}k` : `R${formatNumber(n, 0, lang)}`)
  const mm = (n: number) => `${formatNumber(n, 0, lang)} mm`
  const pct = (n: number) => `${n > 0 ? '+' : ''}${formatNumber(n, 0, lang)}%`
  const monthName = (m: number) => new Intl.DateTimeFormat(lang === 'af' ? 'af-ZA' : 'en-ZA', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, m, 15)))
  const md = (s: string) => new Intl.DateTimeFormat(lang === 'af' ? 'af-ZA' : 'en-ZA', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`2026-${s}T12:00:00Z`))

  // Weather history, scaled to the farm's own rain gauge where it has readings.
  let years = climate?.years ?? {}
  const gauge = (() => {
    if (!climate || !rainLog.data?.length) return { factor: 1, months: 0 }
    const byMonth = new Map<string, number>()
    for (const [d, v] of dailyRain(rainLog.data)) byMonth.set(d.slice(0, 7), (byMonth.get(d.slice(0, 7)) ?? 0) + v)
    const pairs = [...byMonth.entries()].map(([m, g]) => ({ month: m, gauge: g, satellite: years[m.slice(0, 4)]?.rain[Number(m.slice(5, 7)) - 1] ?? -1 })).filter((p) => p.satellite >= 0)
    return gaugeFactor(pairs)
  })()
  years = scaleRain(years, gauge.factor)
  const seasonRows = rainByYear(years)
  const stats = seasonRows.length ? rainStats(seasonRows) : null
  const track = trackRecord(years)
  const normals = monthNormals(years)
  const breakDates = autumnBreak(years)
  const lastMonth = climate ? Number(climate.lastDate.slice(5, 7)) - 1 : 0
  const current = climate ? seasonSoFar((climate.currentYearRain ?? []).map((v) => v * gauge.factor), climate.lastDate, years) : null

  // El Niño / La Niña: how this area did in each phase, and the forecast for the coming winter (May–July).
  const analogs = enso && seasonRows.length ? ensoAnalogs(seasonRows, enso.oni) : null
  const winterProb = enso?.probs.find((p) => p.season === 'MJJ') ?? enso?.probs[enso.probs.length - 1] ?? null
  const tilt = analogs && year > thisYear ? ensoTilt(analogs, winterProb) : null
  const lastOni = enso?.oni[enso.oni.length - 1]

  // Rain for the chosen year: this year = what fell plus the usual for the rest; next year = history, tilted by the outlook.
  const tiltF = (tilt ?? 100) / 100
  const yearRain = year === thisYear && current
    ? { dry: current.dry, normal: current.normal, wet: current.wet }
    : stats ? widenRain({ dry: Math.round(stats.dry * tiltF), normal: Math.round(stats.normal * tiltF), wet: Math.round(stats.wet * tiltF) }) : null

  // Crops: this year's plantings, or for next year the rotation suggestion per field.
  const { plantings = [], harvests = [] } = records.data ?? {}
  const seasonYear = new Map((seasons.data ?? []).map((s) => [s.id, s.year]))
  const ownResults = harvests.map((h) => {
    const p = plantings.find((x) => x.field_id === h.field_id && x.season_id === h.season_id)
    const y = h.season_id ? seasonYear.get(h.season_id) : undefined
    const gsr = y ? seasonRows.find((r) => r.year === y)?.mm : undefined
    return p && gsr && h.yield_per_ha ? { crop: p.crop, tPerHa: Number(h.yield_per_ha), seasonRainMm: gsr, year: y! } : null
  }).filter((x): x is { crop: string; tPerHa: number; seasonRainMm: number; year: number } => !!x)
  const share = achievedShare(ownResults)
  const shareOf = (crop: string) => cropShare(ownResults, crop).share
  const fieldPlan: { field: string; crop: string; ha: number | null; planned: boolean }[] = []
  for (const f of (fields.data ?? []).filter((x) => x.use !== 'grazing')) {
    const hist = plantings.filter((p) => p.field_id === f.id).map((p) => ({ year: seasonYear.get(p.season_id) ?? 0, crop: p.crop }))
    const now = hist.find((h) => h.year === year)
    if (now) fieldPlan.push({ field: f.name, crop: now.crop, ha: f.hectares, planned: true })
    else if (year > thisYear && hist.length) {
      const next = suggestedNextCrops(hist)[0]
      if (next) fieldPlan.push({ field: f.name, crop: next, ha: f.hectares, planned: false })
    }
  }
  const est = estimates.data ?? []
  const cropList = [...new Set([...fieldPlan.map((p) => p.crop), ...est.filter((e) => e.kind === 'crop').map((e) => e.name)])].filter((c) => WATER_USE[c])

  // Prices in Rand, and where they may go by harvest (December of the chosen year).
  const fx = markets?.fx ?? []
  const horizon = Math.max(1, (year - thisYear) * 12 + (11 - Number(today.slice(5, 7)) + 1))
  const priceRows = MARKETS.map((m) => {
    const s = markets?.series[m.key]
    if (!s || !s.points.length || s.points[s.points.length - 1][0] < `${thisYear - 1}`) return null
    const rand = inRand(s.points, fx)
    const o = priceOutlook(rand, horizon)
    return o ? { ...m, unit: s.unit.replace('$', 'R'), rand, o } : null
  }).filter((x): x is NonNullable<typeof x> => !!x)
  const priceFor = (crop: string) => {
    const e = est.find((x) => x.kind === 'crop' && x.name === crop)
    const m = priceRows.find((p) => p.crop === crop)
    const base = e?.price_per_t ? Number(e.price_per_t) : m ? m.o.last : null
    if (!base) return null
    const f = m?.o ?? { low: 0.85, likely: 1, high: 1.15 }
    return { now: base, low: base * f.low, likely: base * f.likely, high: base * f.high, own: !!e?.price_per_t }
  }
  const tha = (n: number) => `${formatNumber(n, 1, lang)} t/ha`

  // Rain reached in 9, 7, 5, 3 and 1 years in 10: this year = what fell plus the rest of the season, next year = history × outlook.
  const rainChances = !stats ? [] : year === thisYear && current
    ? (current.rest.length ? rainAtChances(current.rest) : rainAtChances([{ mm: 0 }])).map((c) => ({ chance: c.chance, mm: current.soFar + c.mm }))
    : rainAtChances(seasonRows, tiltF)
  const odds = year > thisYear && enso && seasonRows.length ? tercileOdds(seasonRows, enso.oni, winterProb) : null

  // Rain adding up from 1 April: the normal season's shape, the dry–wet spread, what fell and where it is heading.
  const buildUp = (() => {
    if (!stats || !climate || !yearRain) return null
    const med = GROWING.map((m) => normals[m].rain ?? 0)
    const total = med.reduce((a, b) => a + b, 0) || 1
    let c = 0
    const shape = [0, ...med.map((v) => (c += v) / total)]
    const rows: BuildUpRow[] = shape.map((f, i) => ({ name: i === 0 ? '' : monthName(GROWING[i - 1]), normal: Math.round(f * stats.normal), band: [Math.round(f * stats.dry), Math.round(f * stats.wet)] }))
    if (year === thisYear && current) {
      const done = Math.min(GROWING.length, Math.max(0, lastMonth - GROWING[0] + 1))
      let cum = 0
      for (let i = 0; i <= done; i++) {
        if (i > 0) cum += (climate.currentYearRain?.[GROWING[i - 1]] ?? 0) * gauge.factor
        rows[i].recorded = Math.round(cum)
      }
      if (done < GROWING.length) {
        // Share the likely rest of the season over the months to come in their usual proportions, so the line ends on the likely total.
        const toCome = GROWING.slice(done).map((m) => normals[m].rain ?? 0)
        const usual = toCome.reduce((a, b) => a + b, 0) || 1
        let p = cum
        rows[done].predicted = Math.round(cum)
        for (let i = done + 1; i < rows.length; i++) { p += ((current.normal - cum) * toCome[i - done - 1]) / usual; rows[i].predicted = Math.round(p) }
      }
      return { rows, soFar: current.soFar, likely: current.normal }
    }
    rows.forEach((r, i) => { r.predicted = Math.round(shape[i] * yearRain.normal) })
    return { rows, soFar: null, likely: yearRain.normal }
  })()

  // Big numbers at the top: season rain, the main crop's yield and (owners) its price.
  const mainCrop = cropList[0]
  const big: BigNumber[] = []
  if (yearRain) {
    big.push({ title: t('ol_bigRain', { year }), value: mm(yearRain.normal), range: `${formatNumber(yearRain.dry, 0, lang)}–${mm(yearRain.wet)}`, lo: yearRain.dry, mid: yearRain.normal, hi: yearRain.wet,
      mark: current?.soFar, markLabel: current ? t('ol_markThisYear', { v: mm(current.soFar) }) : undefined, done: t('ol_seasonDone') })
    if (mainCrop) {
      const y = yieldScenarios(mainCrop, yearRain, shareOf(mainCrop))
      const lastHarvest = ownResults.filter((r) => r.crop === mainCrop).at(-1)
      big.push({ title: t('ol_bigYield', { crop: w(mainCrop) }), value: tha(y.normal!), range: `${formatNumber(y.dry!, 1, lang)}–${tha(y.wet!)}`, lo: y.dry!, mid: y.normal!, hi: y.wet!,
        mark: lastHarvest?.tPerHa, markLabel: lastHarvest ? t('ol_markHarvest', { v: tha(lastHarvest.tPerHa) }) : undefined, done: t('ol_seasonDone') })
      const price = isOwner ? priceFor(mainCrop) : null
      if (price) big.push({ title: t('ol_bigPrice', { crop: w(mainCrop) }), value: `${Rk(price.likely)}/t`, range: `${Rk(price.low)}–${Rk(price.high)}`, lo: price.low, mid: price.likely, hi: price.high,
        mark: price.now, markLabel: t('ol_markPrice', { v: `${R(price.now)}/t` }) })
    }
  }

  // What this tab predicts for the chosen year, saved monthly for the scorecard.
  if (yearRain && cropList.length) {
    snapshot.current = {
      year,
      data: {
        rain: yearRain, share: share.share, shares: Object.fromEntries(cropList.map((c) => [c, shareOf(c)])),
        yields: Object.fromEntries(cropList.map((c) => [c, yieldScenarios(c, yearRain, shareOf(c))])),
        prices: Object.fromEntries(cropList.map((c) => [c, priceFor(c)]).filter(([, p]) => p)),
      },
    }
  }

  // Gauge rain per day and this season's plantings, for the planting-rain and flowering cards.
  const gaugeByDay = dailyRain(rainLog.data ?? [])
  const fieldName = new Map((fields.data ?? []).map((f) => [f.id, f.name]))
  const seasonPlantings = plantings.filter((p) => seasonYear.get(p.season_id) === thisYear).map((p) => ({ crop: p.crop, planting_date: p.planting_date, field: fieldName.get(p.field_id) }))
  const forecastDays = weather.data?.days ?? []

  // What-if crop mix: start from this year's plantings (or next year's suggestions), with the farm's own prices where it has them.
  const startHa: Record<string, number> = {}
  for (const p of fieldPlan) startHa[p.crop] = (startHa[p.crop] ?? 0) + Number(p.ha ?? 0)
  const econ: CropEcon[] = Object.keys(WATER_USE).map((c) => {
    const p = priceFor(c)
    const e = est.find((x) => x.kind === 'crop' && x.name === c)
    const d = DEFAULT_ECON[c]
    return { crop: c, price: p ? { low: p.low, likely: p.likely, high: p.high } : { low: d.price * 0.85, likely: d.price, high: d.price * 1.15 }, cost: Number(e?.input_cost_per_ha ?? d.cost), own: !!e }
  })

  // Scorecard: for finished seasons, what was predicted against what happened.
  const scoreYears: ScoreYear[] = []
  const harvestsByYear = harvests.map((h) => {
    const p = plantings.find((x) => x.field_id === h.field_id && x.season_id === h.season_id)
    const y = h.season_id ? seasonYear.get(h.season_id) : undefined
    return p && y && h.yield_per_ha ? { crop: p.crop, year: y, tPerHa: Number(h.yield_per_ha) } : null
  }).filter((x): x is { crop: string; year: number; tPerHa: number } => !!x)
  const seasonDone = Number(today.slice(5, 7)) >= 11
  for (let y = thisYear - 3; y <= (seasonDone ? thisYear : thisYear - 1); y++) {
    const actualRain = seasonRows.find((r) => r.year === y)?.mm ?? (y === thisYear && current ? current.soFar : undefined)
    const saved = (snapshots.data ?? []).filter((x) => x.year === y && x.made_month < `${y}-05`).sort((a, b) => a.made_month.localeCompare(b.made_month))[0]
    const savedData = saved?.data as { rain?: { dry: number; normal: number; wet: number }; yields?: Record<string, { dry: number; normal: number; wet: number }> } | undefined
    const before = seasonRows.filter((r) => r.year < y)
    const hind = before.length >= 10 ? rainStats(before) : null
    const predRain = savedData?.rain ?? (hind ? widenRain({ dry: hind.dry, normal: hind.normal, wet: hind.wet }) : null)
    const crops = [...new Set(harvestsByYear.filter((r) => r.year === y).map((r) => r.crop))].map((c) => {
      const got = harvestsByYear.filter((r) => r.year === y && r.crop === c)
      const pred = savedData?.yields?.[c] ?? (predRain ? yieldScenarios(c, predRain, shareOf(c)) : null)
      return pred && pred.dry != null ? { crop: c, pred: pred as { dry: number; normal: number; wet: number }, actual: got.reduce((a, r) => a + r.tPerHa, 0) / got.length } : null
    }).filter((x): x is NonNullable<typeof x> => !!x)
    const budgetLines = (budgets.data?.lines ?? []).filter((l) => l.year === y)
    let money: ScoreYear['money']
    if (isOwner && budgetLines.length && y < thisYear) {
      const a = actuals(y, {
        costs: (costs.data ?? []).map((c) => ({ date: c.date, category: c.category, amount: Number(c.amount) })),
        ops: (records.data?.operations ?? []).map((o) => ({ date: o.date, cost: o.cost })),
        plantings, payments: (payments.data ?? []).map((p) => ({ date: p.date, amount: Number(p.amount) })),
      })
      const sum = (xs: number[]) => xs.reduce((m, v) => m + v, 0)
      money = { plan: budgetLines.reduce((m, l) => m + (l.kind === 'income' ? 1 : -1) * Number(l.amount), 0), actual: sum(a.income) - sum(a.expense) }
    }
    if ((predRain && actualRain != null) || crops.length) {
      scoreYears.push({ year: y, source: savedData ? 'saved' : 'worked-out', madeMonth: saved?.made_month, rain: predRain && actualRain != null ? { pred: predRain, actual: actualRain } : undefined, crops, money })
    }
  }

  // Fertiliser: cheap or dear compared with the last 5 years.
  const fertNotes = priceRows.filter((p) => ['dap', 'urea', 'potash'].includes(p.key)).map((p) => ({ p, r: priceRank(p.rand) })).filter((x) => x.r && (x.r.cheap || x.r.dear))

  const err = (p: unknown) => (p && typeof p === 'object' && 'error' in p ? String((p as { error: string }).error) : null)
  const sourceErrors = [err(outlook.data?.climate), err(outlook.data?.enso), err(outlook.data?.markets)].filter(Boolean)

  // Calendar for the chosen year.
  const cal = calendar.filter((c) => c.start.startsWith(String(year)))
  const yearTasks = (tasks.data ?? []).filter((x) => x.due_date?.startsWith(String(year)) && !x.group_id)

  return (
    <div className="page stack">
      <Link to="/menu" className="back">‹ {t('menu')}</Link>
      <h1>🔮 {t('ol_title')}</h1>
      <div className="segmented">
        {[thisYear, thisYear + 1].map((y) => <button key={y} className={year === y ? 'on' : ''} onClick={() => setYear(y)}>{y}</button>)}
      </div>
      <ErrorText error={outlook.error} />
      {sourceErrors.length > 0 && <p className="warning small">{t('ol_someMissing')} {sourceErrors.join(' · ')}</p>}

      {yearRain && stats && (
        <SeasonScene year={year} rain={yearRain} normal={stats.normal} soFar={year === thisYear ? current?.soFar : undefined} done={year === thisYear && !!current?.finished} format={mm} />
      )}
      {big.length > 0 && <BigNumbers cards={big} />}
      {year === thisYear && <PlantingRainCard today={today} gaugeByDay={gaugeByDay} forecast={forecastDays} usual={breakDates ? md(breakDates.usual) : undefined} />}
      {year === thisYear && <FloweringCard plantings={seasonPlantings} forecast={forecastDays} today={today} />}

      {/* In short */}
      <section className="card stack">
        <h2>{t('ol_inShort', { year })}</h2>
        <ul className="bullets">
          {year === thisYear && current && stats && (
            <li>🌧️ {t('ol_sumRainNow', { soFar: mm(current.soFar), pct: Math.round((current.soFar / stats.normal) * 100), normal: mm(stats.normal) })}</li>
          )}
          {year > thisYear && yearRain && (
            <li>🌧️ {t('ol_sumRainNext', { dry: mm(yearRain.dry), normal: mm(yearRain.normal), wet: mm(yearRain.wet) })}{tilt != null && tilt !== 100 ? ` ${t('ol_sumTilt', { pct: tilt })}` : ''}</li>
          )}
          {lastOni && <li>🌊 {t(`ol_enso_${ensoPhase(lastOni.anom)}` as DictKey)} {winterProb ? t('ol_ensoWinter', { el: winterProb.elNino, neu: winterProb.neutral, la: winterProb.laNina }) : ''}</li>}
          {yearRain && cropList.slice(0, 3).map((c) => {
            const y = yieldScenarios(c, yearRain, shareOf(c))
            const settled = y.dry === y.wet
            return <li key={c}>🌾 {settled
              ? t('ol_sumYieldDone', { crop: w(c), normal: formatNumber(y.normal, 2, lang) })
              : t('ol_sumYield', { crop: w(c), normal: formatNumber(y.normal, 2, lang), dry: formatNumber(y.dry, 2, lang), wet: formatNumber(y.wet, 2, lang) })}</li>
          })}
          {isOwner && priceRows.filter((p) => p.crop).map((p) => (
            <li key={p.key}>💰 {t('ol_sumPrice', { what: t(p.label), trend: pct(p.o.trendPerYear), last: pct(p.o.changeLastYear ?? 0) })}</li>
          ))}
          {isOwner && fertNotes.map(({ p, r }) => (
            <li key={`fert-${p.key}`}>{r!.cheap ? '🟢' : '🔴'} {t(r!.cheap ? 'pa_fertCheap' : 'pa_fertDear', { what: t(p.label) })}</li>
          ))}
          {year > thisYear && breakDates && <li>🌱 {t('ol_sumBreak', { usual: md(breakDates.usual), early: md(breakDates.early), late: md(breakDates.late) })}</li>}
          {stats && <li>📈 {stats.perDecade >= 0 ? t('ol_sumTrendUp', { n: mm(Math.abs(stats.perDecade)) }) : t('ol_sumTrendDown', { n: mm(Math.abs(stats.perDecade)) })}</li>}
        </ul>
        <p className="tiny muted">{t('ol_disclaimer')}</p>
      </section>

      {/* Rain adding up through the season */}
      {buildUp && stats && (
        <ChartCard title={t('ol_buildUpTitle', { year })} legend={false} note={year === thisYear ? t('ol_buildUpNow') : t('ol_buildUpNext')}
          chart={<SeasonBuildUp data={buildUp.rows} format={mm} footer={(
            <div className="build-up-sum">
              {buildUp.soFar != null && <span style={{ color: '#1f5fae' }}>{t('ol_buildSoFar', { v: mm(buildUp.soFar) })}</span>}
              <strong style={{ color: '#c4511f' }}>{t('ol_buildLikely', { v: mm(buildUp.likely) })}</strong>
              <span className="muted">{t('ol_buildNormal', { v: mm(stats.normal) })}</span>
            </div>
          )} />}
          table={<table className="table"><thead><tr><th /><th className="num">{t('ol_normalSeason')}</th><th className="num">{t('ol_dryToWet')}</th><th className="num">{year === thisYear ? t('ol_soFarKey') : t('ol_predicted')}</th></tr></thead>
            <tbody>{buildUp.rows.slice(1).map((r) => (
              <tr key={r.name}><td>{r.name}</td><td className="num">{r.normal}</td><td className="num">{r.band[0]}–{r.band[1]}</td><td className="num">{r.recorded ?? (r.predicted != null ? `${r.predicted}*` : '–')}</td></tr>
            ))}</tbody></table>}
        />
      )}

      {/* How far off these predictions have been */}
      {track.length > 0 && (
        <ChartCard title={t('ol_trackTitle')} legend={false} note={t('ol_trackNote', { n: track[0].seasons })}
          chart={<TrackRecord steps={track} monthName={monthName} format={mm} />}
          table={<table className="table"><thead><tr><th /><th className="num">{t('ol_trackMiss')}</th><th className="num">{t('ol_trackInside')}</th><th className="num">{t('ol_trackWidth')}</th></tr></thead>
            <tbody>{track.map((s) => (
              <tr key={String(s.after)}><td>{s.after == null ? t('ol_trackBefore') : t('ol_trackAfter', { month: monthName(s.after) })}</td><td className="num">{mm(s.miss)}</td><td className="num">{s.inside}/{s.seasons}</td><td className="num">{mm(s.width)}</td></tr>
            ))}</tbody></table>}
        />
      )}

      {/* Drier or wetter next winter */}
      {odds && (
        <ChartCard title={t('ol_oddsTitle', { year })} legend={false} note={t('ol_oddsNote')}
          chart={<OddsBar {...odds} />}
          table={<table className="table"><tbody>
            <tr><td>{t('ol_drier')}</td><td className="num">{odds.drier}%</td></tr>
            <tr><td>{t('ol_normal')}</td><td className="num">{odds.normal}%</td></tr>
            <tr><td>{t('ol_wetter')}</td><td className="num">{odds.wetter}%</td></tr>
          </tbody></table>}
        />
      )}

      {/* Growing-season rain, every year since 1981, with this / next year predicted */}
      {stats && yearRain && (
        <ChartCard title={t('ol_seasonRain')} note={t('ol_seasonRainNote', { years: stats.years })}
          chart={(() => {
            const all: BarRow[] = [
              ...seasonRows.filter((r) => r.year < year && !(year === thisYear + 1 && r.year === thisYear)).map((r): BarRow => ({ name: String(r.year), recorded: r.mm })),
              ...(year > thisYear && current ? [{ name: String(thisYear), predicted: current.normal, low: current.dry, high: current.wet }] : []),
              { name: String(year), predicted: yearRain.normal, low: yearRain.dry, high: yearRain.wet },
            ]
            const f = (n: number) => formatNumber(n, 0, lang)
            return [
              { label: t('ol_viewRecent'), chart: <RecordedPredictedBars format={f} data={all.slice(-6)} /> },
              { label: t('ol_view10'), chart: <RecordedPredictedBars format={f} data={all.slice(-12)} /> },
              { label: t('ol_viewAll'), chart: <ScrollingBars format={f} data={all} /> },
            ]
          })()}
          table={<table className="table"><tbody>
            <tr><td>{t('ol_dryYear')}</td><td className="num">{mm(stats.dry)}</td></tr>
            <tr><td>{t('ol_normalYear')}</td><td className="num">{mm(stats.normal)}</td></tr>
            <tr><td>{t('ol_wetYear')}</td><td className="num">{mm(stats.wet)}</td></tr>
            <tr><td>{t('ol_trend')}</td><td className="num">{pct(Math.round((stats.perDecade / stats.normal) * 100))} / 10 {t('ol_yearsWord')}</td></tr>
            {stats.recentVsEarlier != null && <tr><td>{t('ol_recentVsEarlier')}</td><td className="num">{pct(stats.recentVsEarlier)}</td></tr>}
            <tr><td>{t('ol_driest')}</td><td className="num">{stats.driest.map((d) => `${d.year} (${formatNumber(d.mm, 0, lang)})`).join(', ')}</td></tr>
            <tr><td>{t('ol_wettest')}</td><td className="num">{stats.wettest.map((d) => `${d.year} (${formatNumber(d.mm, 0, lang)})`).join(', ')}</td></tr>
            <tr><td><strong>{year} ({t('ol_predicted').toLowerCase()})</strong></td><td className="num"><strong>{mm(yearRain.normal)}</strong> ({formatNumber(yearRain.dry, 0, lang)}–{formatNumber(yearRain.wet, 0, lang)})</td></tr>
          </tbody></table>}
        />
      )}

      {/* Month by month for the chosen year */}
      {climate && (
        <ChartCard title={t('ol_monthRain', { year })} note={year === thisYear ? t('ol_monthRainNowNote') : t('ol_monthRainNextNote')}
          chart={<RecordedPredictedBars format={(n) => formatNumber(n, 0, lang)} data={normals.map((n, m): BarRow => {
            const done = year === thisYear && m < lastMonth
            const fell = (climate.currentYearRain?.[m] ?? 0) * gauge.factor
            return done
              ? { name: monthName(m), recorded: Math.round(fell) }
              : { name: monthName(m), predicted: n.rain != null ? Math.round(n.rain * (GROWING.includes(m) ? tiltF : 1)) : null, low: n.rainDry, high: n.rainWet }
          })} />}
          table={<table className="table"><thead><tr><th /><th className="num">{t('ol_rainUsual')}</th><th className="num">{t('ol_tmax')}</th><th className="num">{t('ol_tmin')}</th><th className="num">{t('ol_frost')}</th></tr></thead>
            <tbody>{normals.map((n) => (
              <tr key={n.month}><td>{monthName(n.month)}</td><td className="num">{n.rain ?? '–'} <span className="tiny muted">({n.rainDry}–{n.rainWet})</span></td>
                <td className="num">{n.tmax ?? '–'}°</td><td className="num">{n.tmin ?? '–'}°</td><td className="num">{n.frostChance ? `${n.frostChance}%` : '–'}</td></tr>
            ))}</tbody></table>}
        />
      )}

      {/* El Niño / La Niña */}
      {enso && analogs && (
        <ChartCard title={t('ol_ensoTitle')} legend={false}
          note={<>{t('ol_ensoNote')} {enso.issued ? `NOAA, ${enso.issued}.` : ''}</>}
          chart={(() => {
            const rows = (from: number) => enso.oni.filter((o) => o.year >= from).map((o): LineRow => ({ name: `${o.year}-${String(ENSO_MID[o.season] ?? 1).padStart(2, '0')}`, label: `${o.season} ${o.year}`, recorded: o.anom }))
            const f = (n: number) => formatNumber(n, 1, lang)
            return [
              { label: t('ol_view2y'), chart: <RecordedPredictedLine format={f} data={rows(thisYear - 1)} /> },
              { label: t('ol_viewAll'), chart: <RecordedPredictedLine format={f} data={rows(1981)} /> },
            ]
          })()}
          table={<>
            <table className="table"><thead><tr><th>{t('ol_season3')}</th><th className="num">{t('ol_laNina')}</th><th className="num">{t('ol_neutral')}</th><th className="num">{t('ol_elNino')}</th></tr></thead>
              <tbody>{enso.probs.map((p) => <tr key={p.season}><td>{p.season}</td><td className="num">{p.laNina}%</td><td className="num">{p.neutral}%</td><td className="num">{p.elNino}%</td></tr>)}</tbody></table>
            <table className="table"><thead><tr><th>{t('ol_inPastWinters')}</th><th className="num">{t('ol_years')}</th><th className="num">{t('ol_rainVsNormal')}</th></tr></thead>
              <tbody>{(['elNino', 'neutral', 'laNina'] as const).map((k) => <tr key={k}><td>{t(k === 'elNino' ? 'ol_elNino' : k === 'laNina' ? 'ol_laNina' : 'ol_neutral')}</td><td className="num">{analogs[k].years}</td><td className="num">{analogs[k].percentOfNormal != null ? `${analogs[k].percentOfNormal}%` : '–'}</td></tr>)}</tbody></table>
          </>}
        />
      )}
      {analogs && <p className="small muted">{t('ol_ensoLocal', { el: analogs.elNino.percentOfNormal ?? '–', la: analogs.laNina.percentOfNormal ?? '–' })}</p>}

      {/* Yields */}
      {yearRain && cropList.length > 0 && (
        <ChartCard title={t('ol_yieldTitle', { year })}
          note={share.from ? t('ol_yieldOwn', { n: share.from, pct: Math.round(share.share * 100) }) : t('ol_yieldDefault', { pct: Math.round(share.share * 100) })}
          chart={[
            { label: t('ol_viewRange'), legend: <RangeKey tick={ownResults.length ? t('ol_viewPast') : undefined} />, chart: <RangeRows format={tha} rows={cropList.map((c) => {
              const y = yieldScenarios(c, yearRain, shareOf(c))
              return { label: w(c), lo: y.dry!, mid: y.normal!, hi: y.wet!, mark: ownResults.filter((r) => r.crop === c).at(-1)?.tPerHa }
            })} /> },
            ...cropList.filter((c) => { const y = yieldScenarios(c, yearRain, shareOf(c)); return y.dry !== y.wet }).map((c) => ({
              label: w(c), legend: false,
              chart: <><ChanceLadder format={tha} rungs={rainChances.map((r) => ({ chance: r.chance, value: yieldScenarios(c, { dry: r.mm, normal: r.mm, wet: r.mm }, shareOf(c)).normal ?? 0 }))} /><p className="tiny muted">{t('ol_ladderNote')}</p></>,
            })),
            ...(ownResults.length ? [{ label: t('ol_viewPast'), chart: <RecordedPredictedBars format={(n) => formatNumber(n, 1, lang)} data={cropList.flatMap((c) => {
              const y = yieldScenarios(c, yearRain, shareOf(c))
              const own = ownResults.filter((r) => r.crop === c).slice(-3).map((r): BarRow => ({ name: `${w(c)} ${r.year}`, recorded: r.tPerHa }))
              return [...own, { name: `${w(c)} ${year}`, predicted: y.normal, low: y.dry, high: y.wet }]
            })} /> }] : []),
          ]}
          table={<table className="table"><thead><tr><th>{t('crop')}</th><th className="num">{t('ol_dry')}</th><th className="num">{t('ol_normal')}</th><th className="num">{t('ol_wet')}</th></tr></thead>
            <tbody>{cropList.map((c) => {
              const y = yieldScenarios(c, yearRain, shareOf(c))
              return <tr key={c}><td>{w(c)}</td><td className="num">{formatNumber(y.dry, 2, lang)} t/ha</td><td className="num"><strong>{formatNumber(y.normal, 2, lang)} t/ha</strong></td><td className="num">{formatNumber(y.wet, 2, lang)} t/ha</td></tr>
            })}</tbody></table>}
        />
      )}
      {year > thisYear && fieldPlan.length > 0 && (
        <section className="card">
          <h2>🔄 {t('ol_rotationTitle', { year })}</h2>
          <ul className="list">{fieldPlan.map((p) => <li key={p.field} className="row"><span className="grow">{p.field}</span><strong>{w(p.crop)}</strong>{!p.planned && <span className="tiny muted"> {t('ol_suggested')}</span>}</li>)}</ul>
          <p className="tiny muted">{t('rotationDisclaimer')}</p>
        </section>
      )}

      {/* Livestock */}
      {yearRain && <LivestockOutlookCard year={year} groups={groups.data ?? []} estimates={est} settings={settings.data} rain={yearRain} isOwner={isOwner} />}

      {/* Markets (owners) */}
      {isOwner && priceRows.length > 0 && (
        <ChartCard title={t('ol_marketsTitle')}
          note={<>{t('ol_marketsNote')} {markets?.updated ? `World Bank, ${markets.updated}.` : ''}</>}
          legend={<FanKey />}
          chart={(['1y', '5y'] as const).map((span) => ({
            label: t(span === '1y' ? 'ol_view1y' : 'ol_view5y'),
            chart: <div className="stack">{priceRows.filter((p) => ['rapeseedOil', 'wheat', 'lamb', 'dap'].includes(p.key)).map((p) => {
              const hist = p.rand.slice(span === '1y' ? -13 : -61)
              const last = hist[hist.length - 1]
              const [yy, mo] = last[0].split('-').map(Number)
              const ff = fanFactors(p.o)
              // Month by month to harvest. The trend grows with time; the uncertainty with the square root of time.
              const ahead = Array.from({ length: horizon }, (_, i): FanRow => {
                const f = (i + 1) / horizon
                const band = (x: number) => last[1] * Math.pow(p.o.likely, f) * Math.pow(x / p.o.likely, Math.sqrt(f))
                return { name: new Date(Date.UTC(yy, mo - 1 + i + 1, 1)).toISOString().slice(0, 7), predicted: last[1] * Math.pow(p.o.likely, f), inner: [band(ff.low), band(ff.high)], outer: [band(ff.outerLow), band(ff.outerHigh)] }
              })
              const today = last[0]
              return (
                <div key={p.key}>
                  <div className="fan-head"><h3 className="h4">{t(p.label)} <span className="tiny muted">({p.unit})</span></h3>
                    <span className="fan-to">{t('ol_fanBy', { year, v: '' })}<strong style={{ color: '#c4511f' }}>{R(p.o.last * p.o.likely)}</strong></span></div>
                  <PriceFan format={R} axis={Rk} today={today} data={[
                    ...hist.slice(0, -1).map(([m, v]): FanRow => ({ name: m, recorded: v })),
                    { name: today, recorded: last[1], predicted: last[1], inner: [last[1], last[1]], outer: [last[1], last[1]] },
                    ...ahead,
                  ]} />
                </div>
              )
            })}<p className="tiny muted">{t('ol_fanNote')}</p></div>,
          }))}
          table={<table className="table"><thead><tr><th /><th className="num">{t('ol_now')}</th><th className="num">{t('ol_lastYear')}</th><th className="num">{t('ol_trend5')}</th><th className="num">{t('ol_byHarvest', { year })}</th></tr></thead>
            <tbody>{priceRows.map((p) => (
              <tr key={p.key}><td>{t(p.label)}<div className="tiny muted">{p.unit}</div></td><td className="num">{R(p.o.last)}</td><td className="num">{p.o.changeLastYear != null ? pct(p.o.changeLastYear) : '–'}</td>
                <td className="num">{pct(p.o.trendPerYear)} {t('ol_perYear')}</td><td className="num">{R(p.o.last * p.o.likely)}<div className="tiny muted">{R(p.o.last * p.o.low)}–{R(p.o.last * p.o.high)}</div></td></tr>
            ))}</tbody></table>}
        />
      )}

      {isOwner && priceRows.length > 0 && <PriceAlertsCard series={priceRows.map((p) => ({ key: p.key, label: t(p.label), unit: `/${p.per}`, now: p.o.last }))} />}

      {/* Profit (owners) */}
      {isOwner && yearRain && cropList.map((c) => {
        const price = priceFor(c)
        const e = est.find((x) => x.kind === 'crop' && x.name === c)
        if (!price || !e?.input_cost_per_ha) return null
        const ha = fieldPlan.filter((p) => p.crop === c).reduce((s, p) => s + Number(p.ha ?? 0), 0) || 1
        const y = yieldScenarios(c, yearRain, shareOf(c))
        const g = marginGrid(ha, y, price, Number(e.input_cost_per_ha))
        return (
          <ChartCard key={c} title={t('ol_profitTitle', { crop: w(c), year })}
            note={ha > 1 ? t('ol_profitNoteHa', { ha: formatNumber(ha, 0, lang), cost: R(Number(e.input_cost_per_ha)), price: price.own ? t('ol_yourPrice') : t('ol_worldPrice') }) : t('ol_profitNotePerHa', { cost: R(Number(e.input_cost_per_ha)) })}
            legend={<p className="tiny muted">{t('ol_profitRows')}</p>}
            chart={<RangeRows zero format={Rk} rows={(['dry', 'normal', 'wet'] as const).map((k) => ({ label: t(`ol_${k}` as DictKey), sub: tha(y[k] ?? 0), lo: g[k].low ?? 0, mid: g[k].likely ?? 0, hi: g[k].high ?? 0 }))} />}
            table={<table className="table"><thead><tr><th /><th className="num">{t('ol_priceLow')}<div className="tiny muted">{R(price.low)}/t</div></th><th className="num">{t('ol_priceLikely')}<div className="tiny muted">{R(price.likely)}/t</div></th><th className="num">{t('ol_priceHigh')}<div className="tiny muted">{R(price.high)}/t</div></th></tr></thead>
              <tbody>{(['dry', 'normal', 'wet'] as const).map((k) => (
                <tr key={k}><td>{t(`ol_${k}` as DictKey)}<div className="tiny muted">{formatNumber(y[k], 2, lang)} t/ha</div></td>
                  {(['low', 'likely', 'high'] as const).map((p) => <td key={p} className={`num ${(g[k][p] ?? 0) < 0 ? 'warn-text' : ''}`}>{g[k][p] != null ? R(g[k][p]!) : '–'}</td>)}</tr>
              ))}</tbody></table>}
          />
        )
      })}

      {/* What if: a different crop mix */}
      {isOwner && yearRain && <CropMixCard key={`${year}-${JSON.stringify(startHa)}`} year={year} rain={yearRain} shareOf={shareOf} econ={econ} startHa={startHa} />}

      {/* How earlier predictions did */}
      {scoreYears.length > 0 && <ScorecardCard years={scoreYears} />}

      {/* Calendar */}
      {(cal.length > 0 || yearTasks.length > 0 || (year > thisYear && breakDates)) && (
        <section className="card">
          <h2>📅 {t('ol_calendarTitle', { year })}</h2>
          <ul className="list">
            {year > thisYear && breakDates && <li className="row"><span className="grow">🌱 {t('ol_breakWindow')}</span><span className="small">{md(breakDates.early)} – {md(breakDates.late)}</span></li>}
            {year > thisYear && normals.some((n) => (n.frostChance ?? 0) >= 20) && (
              <li className="row"><span className="grow">❄️ {t('ol_frostMonths')}</span><span className="small">{normals.filter((n) => (n.frostChance ?? 0) >= 20).map((n) => monthName(n.month)).join(', ')}</span></li>
            )}
            {[...cal.map((c) => ({ key: c.key, date: c.start, text: `${t(`cal_${c.kind}` as DictKey)}: ${c.title}` })), ...yearTasks.map((x) => ({ key: x.id, date: x.due_date!, text: x.title }))]
              .sort((a, b) => a.date.localeCompare(b.date)).map((c) => (
                <li key={c.key} className="row"><span className="grow small">{c.text}</span><span className="small muted">{formatDateShort(c.date, lang)}</span></li>
              ))}
          </ul>
        </section>
      )}

      {gauge.months >= 2 && <p className="tiny muted">{t('ol_gaugeScaled', { n: gauge.months, pct: Math.round(gauge.factor * 100) })}</p>}
      {gauge.months < 2 && <p className="tiny muted">{t('ol_gaugeTip')}</p>}
      <p className="tiny muted">{t('ol_sources')}</p>
    </div>
  )
}
