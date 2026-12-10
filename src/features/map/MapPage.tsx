import { okToAsk } from '../../lib/askPermission'
import L from './leafletGlobal'
import '@geoman-io/leaflet-geoman-free'
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css'
import type { MultiPolygon, Polygon } from 'geojson'
import 'leaflet/dist/leaflet.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ErrorText, SampleBadge } from '../../components/ui'
import { useFarm, useFarmId } from '../../farm/FarmProvider'
import { hectaresFromBoundary, type Boundary } from '../../lib/calc/area'
import { CAMP_COLOUR, cropColour } from '../../lib/crops'
import { formatDate, formatHa, formatNumber } from '../../lib/format'
import { useLivePicture } from '../../lib/liveSatellite'
import { useI18n } from '../../lib/i18n'
import { useCamps, useCurrentPlantings, useFields } from '../../lib/queries'
import { supabase } from '../../lib/supabase'
import { applyAffine, insideRing } from '../../lib/calc/affine'
import { loadOverlay, removeOverlay as forgetOverlay } from '../../lib/mapOverlay'
import { affineImageLayer, toLatLng } from './affineOverlay'
import { PIN_EMOJI, usePins } from '../../lib/farmRecords'
import { PinDetails, PinForm } from './PinSheets'
import { MapSidePanel } from './MapSidePanel'
import { cardFits, cardName, shortName } from './labels'
import { HealthBar, MapSummary } from './MapSummary'
import { farmHealth } from '../../lib/calc/farmHealth'
import { thinRing, type Pt } from './thinDots'
import { addHole } from './holes'
import { buildLayer, LEGEND, loadShownLayers, saveShownLayers, useMapLayers } from './mapLayers'
import { makeFarmLayers, type Progress } from '../../lib/terrain/makeLayers'
import { useLatestChecks, useWaterPipes, useWaterPoints } from '../../lib/water'
import { buildWaterLayer, WATER_LAYER } from '../water/waterLayer'
import { greennessHistory, PATCH_COLOURS, saveGreenness, savedKeys, useFarmPicture, useGreennessDays, useLatestGreenness } from '../../lib/greenness'
import { ndviColour } from '../../lib/calc/cropHealth'
import { useQueryClient } from '@tanstack/react-query'

type Kind = 'field' | 'camp'
interface Area { kind: Kind; id: string; name: string; hectares: number | null; boundary: Boundary | null; isSample: boolean; crop: string | null; grazing?: boolean }
type Mode = 'view' | 'drawing' | 'assign' | 'editing' | 'pin'

// Between Swellendam and Bredasdorp, used until outlines exist.
const DEFAULT_CENTER: L.LatLngTuple = [-34.25, 20.25]
const DEFAULT_ZOOM = 11

const ESRI_IMAGERY = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const ESRI_ATTRIBUTION = 'Imagery &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community'

const table = (k: Kind) => (k === 'field' ? 'fields' : 'camps')

export function MapPage() {
  const { t, w, lang } = useI18n()
  const { isOwner } = useFarm()
  const farmId = useFarmId()
  const qc = useQueryClient()
  const [params, setParams] = useSearchParams()
  const fields = useFields()
  const camps = useCamps()
  const plantings = useCurrentPlantings()
  const pins = usePins()
  const pinGroupRef = useRef<L.LayerGroup | null>(null)
  const [newPin, setNewPin] = useState<{ lat: number; lng: number } | null>(null)
  const [pinId, setPinId] = useState<string | null>(null)
  const selectedPin = pinId ? (pins.data ?? []).find((p) => p.id === pinId) ?? null : null

  const mapEl = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const groupRef = useRef<L.FeatureGroup | null>(null)
  const layersRef = useRef(new Map<string, L.Polygon>())
  const [removeDots, setRemoveDots] = useState(false)
  const [cutting, setCutting] = useState(false)
  const [cutProblem, setCutProblem] = useState(false)
  const thinTol = useRef(3) // metres; each tap on Fewer dots doubles it
  const fittedRef = useRef(false)

  // Extra layers (geology, water, contours ...) that can be switched on and off.
  const mapLayers = useMapLayers()
  const [shownLayers, setShownLayers] = useState<string[]>(() => loadShownLayers(farmId))
  const [layersOpen, setLayersOpen] = useState(false)
  const extraRef = useRef(new Map<string, L.Layer>())
  const [geoBusy, setGeoBusy] = useState<Progress | null>(null)
  const [geoMsg, setGeoMsg] = useState<string | null>(null)

  const [mode, setMode] = useState<Mode>('view')
  const modeRef = useRef<Mode>('view')
  modeRef.current = mode
  const [selected, setSelected] = useState<{ kind: Kind; id: string } | null>(null)
  const [drawTarget, setDrawTarget] = useState<{ kind: Kind; id: string } | null>(null)
  const [pending, setPending] = useState<{ geometry: Boundary; ha: number } | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  // An old farm map photo laid see-through over the satellite view, to trace outlines from.
  // It is lined up with the satellite map (see MapAlignPage), so it moves and zooms with it.
  const [overlay, setOverlay] = useState(() => { const o = loadOverlay(farmId); return o?.t ? o : null })
  const [overlayOpacity, setOverlayOpacity] = useState(0.55)
  const [overlayShown, setOverlayShown] = useState(true)
  const overlayLayer = useRef<ReturnType<typeof affineImageLayer> | null>(null)
  const removeOverlay = () => { if (confirm(t('overlayRemoveAsk'))) { forgetOverlay(farmId); setOverlay(null) } }
  // Names read off the photo, placed on the map: offered as the name when an outline is drawn around one.
  const labelSpots = useMemo(() => (overlay?.t ? overlay.labels.map((l) => {
    const ll = toLatLng(applyAffine(overlay.t!, l.x, l.y))
    return { ...l, lng: ll.lng, lat: ll.lat }
  }) : []), [overlay])

  const areas: Area[] = useMemo(() => [
    ...(fields.data ?? []).map((f) => ({
      kind: 'field' as const, id: f.id, name: f.name, hectares: f.hectares, isSample: f.is_sample,
      boundary: f.boundary_geojson as unknown as Boundary | null, crop: f.use === 'grazing' ? null : plantings.data?.get(f.id)?.crop ?? null,
      grazing: f.use === 'grazing',
    })),
    ...(camps.data ?? []).map((c) => ({
      kind: 'camp' as const, id: c.id, name: c.name, hectares: c.hectares, isSample: c.is_sample,
      boundary: c.boundary_geojson as unknown as Boundary | null, crop: null,
    })),
  ], [fields.data, camps.data, plantings.data])


  /** The small line under a field's name on the map: crop (or camp / grazing) and size. */
  const areaSub = (a: Area) => {
    const what = a.kind === 'camp' ? `🐄 ${t('camp')}` : a.grazing ? `🐑 ${t('map_grazing')}` : a.crop ? `${CROP_EMOJI[a.crop.toLowerCase()] ?? '🌱'} ${cap(w(a.crop))}` : t('map_noCrop')
    return a.hectares ? `${what} · ${formatHa(a.hectares, lang)}` : what
  }

  // Fit the fields into the part of the map not covered by the cards at the bottom.
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const fitPad = (): L.FitBoundsOptions => {
    const h = bottomRef.current ? bottomRef.current.getBoundingClientRect().height + (window.innerWidth < 1024 ? 0 : 24) : 0
    return { paddingTopLeft: [30, 30], paddingBottomRight: [30, 30 + h] }
  }

  const selectedArea = selected ? areas.find((a) => a.kind === selected.kind && a.id === selected.id) ?? null : null

  // Create the map once.
  useEffect(() => {
    if (!mapEl.current || mapRef.current) return
    const map = L.map(mapEl.current, { zoomControl: true, maxZoom: 20 }).setView(DEFAULT_CENTER, DEFAULT_ZOOM)
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>')
    L.tileLayer(ESRI_IMAGERY, { maxNativeZoom: 18, maxZoom: 20, attribution: ESRI_ATTRIBUTION, className: 'sat-tiles' }).addTo(map)
    // Extra layers sit under the field outlines so fields stay easy to tap.
    map.createPane('geo').style.zIndex = '350'
    // The greenness picture lies over the fields but lets taps through to them.
    const lp = map.createPane('live'); lp.style.zIndex = '250'; lp.style.pointerEvents = 'none'
    const gp = map.createPane('green'); gp.style.zIndex = '450'; gp.style.pointerEvents = 'none'
    groupRef.current = L.featureGroup().addTo(map)
    pinGroupRef.current = L.layerGroup().addTo(map)
    // Our own help text replaces Geoman's English-only hints.
    // no snapping: a new or edited outline must not jump onto a neighbouring field's line (Nicholas, 8 Dec 2026)
    map.pm.setGlobalOptions({ allowSelfIntersection: false, snappable: false, tooltips: false })
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The lined-up old map photo (after the map exists).
  useEffect(() => {
    const map = mapRef.current
    overlayLayer.current?.remove()
    overlayLayer.current = null
    if (!map || !overlay?.t || !overlayShown) return
    overlayLayer.current = affineImageLayer(overlay.photo, overlay.w, overlay.h, overlay.t, overlayOpacity)
    overlayLayer.current.addTo(map)
    if (!fittedRef.current && !(fields.data ?? []).some((f) => f.boundary_geojson)) {
      const c = toLatLng(applyAffine(overlay.t, overlay.w / 2, overlay.h / 2))
      map.setView(c, 15)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlay, overlayShown])
  useEffect(() => { overlayLayer.current?.setOpacity(overlayOpacity) }, [overlayOpacity])

  // Show the switched-on extra layers.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const rows = mapLayers.data ?? []
    for (const [key, layer] of extraRef.current) {
      if (!shownLayers.includes(key)) { layer.remove(); extraRef.current.delete(key) }
    }
    for (const row of rows) {
      if (!shownLayers.includes(row.key) || extraRef.current.has(row.key)) continue
      const layer = buildLayer(row, lang === 'af')
      layer.addTo(map)
      extraRef.current.set(row.key, layer)
    }
  }, [mapLayers.data, shownLayers, lang])

  // The farm's water network (from the Water page) as its own layer.
  const navigate = useNavigate()
  const wPoints = useWaterPoints()
  const wPipes = useWaterPipes()
  const wChecks = useLatestChecks()
  const hasWater = !!(wPoints.data?.length || wPipes.data?.length)
  const waterRef = useRef<L.LayerGroup | null>(null)
  useEffect(() => {
    const map = mapRef.current
    waterRef.current?.remove()
    waterRef.current = null
    if (!map || !shownLayers.includes(WATER_LAYER) || !hasWater) return
    waterRef.current = buildWaterLayer(wPoints.data ?? [], wPipes.data ?? [], wChecks.data?.latest ?? new Map(), (id) => navigate(`/water?point=${id}`), (k) => t(k as never)).addTo(map)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shownLayers, wPoints.data, wPipes.data, wChecks.data, hasWater])

  // Crop greenness: the newest clear satellite picture drawn inside every field (patches show), as greenness or as
  // spots weaker / stronger than the rest of the same field. Taps go through to the fields underneath.
  const GREEN_LAYER = 'crop_greenness'
  const greens = useLatestGreenness(farmId)
  const greenRef = useRef<L.ImageOverlay | null>(null)
  const [greenBusy, setGreenBusy] = useState<string | null>(null)
  const [greenView, setGreenView] = useState<'green' | 'patch'>(() => (localStorage.getItem('farm.greenView') === 'patch' ? 'patch' : 'green'))
  const greenAreas = useMemo(() => areas.filter((a) => a.boundary && !a.isSample).map((a) => ({ id: a.id, kind: a.kind, boundary: a.boundary as never })), [areas])
  const greenOn = shownLayers.includes(GREEN_LAYER) && mode === 'view'
  // The date slider: every day with saved greenness in the last year; the newest is shown first.
  const greenDays = useGreennessDays(farmId, greenOn)
  const days = greenDays.data ?? []
  const [slide, setSlide] = useState<number | null>(null)          // where the slider is (null = newest)
  const [dayIdx, setDayIdx] = useState<number | null>(null)        // the day being fetched, set a moment after sliding stops
  useEffect(() => { const h = setTimeout(() => setDayIdx(slide), 450); return () => clearTimeout(h) }, [slide])
  const showIdx = days.length ? Math.min(slide ?? days.length - 1, days.length - 1) : -1
  const picDay = days.length && dayIdx != null ? days[Math.min(dayIdx, days.length - 1)].date : null
  const farmPic = useFarmPicture(farmId, greenAreas, greenOn, picDay)
  const framedRef = useRef(false)
  useEffect(() => {
    if (!greenOn) { framedRef.current = false; return }
    if (framedRef.current || !farmPic.data) return
    framedRef.current = true
    const g = groupRef.current
    if (g && g.getLayers().length) setTimeout(() => mapRef.current?.fitBounds(g.getBounds(), fitPad()), 50)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [greenOn, farmPic.data])
  const dayHealth = showIdx >= 0
    ? farmHealth(areas.filter((a) => a.kind === 'field' && !a.grazing).map((a) => ({ hectares: a.hectares, ndvi: days[showIdx].ndvi.get(a.id) ?? null })))
    : null
  useEffect(() => {
    const map = mapRef.current
    greenRef.current?.remove()
    greenRef.current = null
    if (!map || !greenOn || !farmPic.data) return
    greenRef.current = L.imageOverlay(greenView === 'patch' ? farmPic.data.patchUrl : farmPic.data.greenUrl, farmPic.data.bounds, { pane: 'green', interactive: false, className: 'green-img' }).addTo(map)
  }, [greenOn, farmPic.data, greenView])
  // Live satellite: the newest clear real-colour picture around the farm, over the normal (older, sharper) photo.
  const LIVE_LAYER = 'live_satellite'
  const liveOn = shownLayers.includes(LIVE_LAYER)
  const livePic = useLivePicture(farmId, greenAreas, liveOn)
  const liveRef = useRef<L.ImageOverlay | null>(null)
  useEffect(() => {
    const map = mapRef.current
    liveRef.current?.remove()
    liveRef.current = null
    if (!map || !liveOn || !livePic.data) return
    liveRef.current = L.imageOverlay(livePic.data.url, livePic.data.bounds, { pane: 'live', interactive: false, className: 'live-img' }).addTo(map)
  }, [liveOn, livePic.data])
  const setView = (v: 'green' | 'patch') => { setGreenView(v); localStorage.setItem('farm.greenView', v) }

  // Once a week the saved greenness brings itself up to date when the map is opened (only new pictures are read).
  useEffect(() => {
    if (!greens.data || !greenAreas.length || greenBusy) return
    const newest = [...greens.data.values()].reduce((m, v) => (v.date > m ? v.date : m), '')
    const tried = Number(localStorage.getItem(`farm.greenAuto.${farmId}`) ?? 0)
    if ((newest && Date.now() - Date.parse(newest) < 7 * 86400000) || Date.now() - tried < 86400000) return
    localStorage.setItem(`farm.greenAuto.${farmId}`, String(Date.now()))
    void updateAllGreenness(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [greens.data, greenAreas.length])

  async function updateAllGreenness(quiet = false) {
    const list = greenAreas
    if (!list.length) { setGreenBusy(t('gl_noFields')); return }
    setGreenBusy(t(quiet ? 'chh_auto' : 'chh_looking'))
    try {
      const from = new Date(Date.now() - 240 * 86400000).toISOString().slice(0, 10)
      const have = await savedKeys(farmId, from)
      const rows = await greennessHistory(list, from, { have, onProgress: (done, total) => setGreenBusy(t('chh_busy', { done, total })) })
      await saveGreenness(farmId, rows)
      await qc.invalidateQueries({ queryKey: ['crop_health'] })
      setGreenBusy(t('chh_updatedAll', { n: rows.length, f: new Set(rows.map((r) => r.area_id)).size }))
      if (!quiet && !shownLayers.includes(GREEN_LAYER)) toggleLayer(GREEN_LAYER)
      if (quiet) setGreenBusy(null)
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      setGreenBusy(m === 'too-big' ? t('gl_tooBig') : t('ch_failed', { msg: m }))
    }
  }

  async function makeGeoLayers() {
    const drawn = areas.filter((a) => a.boundary && !a.isSample).map((a) => ({ name: a.name, hectares: a.hectares, boundary: a.boundary as never }))
    if (!drawn.length) { setGeoMsg(t('gl_noFields')); return }
    setGeoMsg(null)
    try {
      const study = await makeFarmLayers(farmId, drawn, setGeoBusy)
      await qc.invalidateQueries({ queryKey: ['map_layers', farmId] })
      setGeoMsg(study.geology ? t('gl_done') : `${t('gl_done')} ${t('gl_noRocks')}`)
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e)
      setGeoMsg(m === 'no-fields' ? t('gl_noFields') : m === 'too-big' ? t('gl_tooBig') : t('gl_failed').replace('{msg}', m))
    } finally {
      setGeoBusy(null)
    }
  }

  function toggleLayer(key: string) {
    const on = !shownLayers.includes(key)
    const next = on ? [...shownLayers, key] : shownLayers.filter((k) => k !== key)
    setShownLayers(next)
    saveShownLayers(farmId, next)
    // Without outlines the map may be far away: go to the layer the first time one is switched on.
    const row = mapLayers.data?.find((r) => r.key === key)
    if (on && row && !areas.some((a) => a.boundary)) {
      const b = L.geoJSON(row.geojson as never).getBounds()
      const map = mapRef.current
      if (map && b.isValid() && (map.getZoom() < 13 || !map.getBounds().intersects(b))) map.fitBounds(b, { padding: [30, 30], maxZoom: 15 })
    }
  }

  // The side panel shows only in view mode on a computer; let the map fill the space it leaves.
  useEffect(() => { mapRef.current?.invalidateSize() }, [mode])

  // Draw outlines whenever the data changes (not while editing a shape).
  useEffect(() => {
    const map = mapRef.current
    const group = groupRef.current
    if (!map || !group || mode === 'editing') return
    group.clearLayers()
    layersRef.current.clear()
    for (const a of areas) {
      if (!a.boundary) continue
      // Grazing fields look like camps on the map.
      const colour = a.kind === 'camp' || a.grazing ? CAMP_COLOUR : cropColour(a.crop)
      const isSel = selected?.kind === a.kind && selected.id === a.id
      const layer = L.geoJSON(a.boundary, {
        style: {
          color: colour, weight: isSel ? 4.5 : 2.5, fillColor: colour, fillOpacity: isSel ? 0.38 : 0.24, opacity: 1,
          dashArray: a.kind === 'camp' ? '8 6' : undefined,
        },
      }).getLayers()[0] as L.Polygon
      layer.bindTooltip(esc(shortName(a.name)), { permanent: true, direction: 'center', className: 'area-label' })
      ;(layer as L.Polygon & { areaName?: string; isSel?: boolean }).areaName = a.name
      ;(layer as L.Polygon & { areaSub?: string }).areaSub = areaSub(a)
      ;(layer as L.Polygon & { areaColour?: string }).areaColour = colour
      ;(layer as L.Polygon & { isSel?: boolean }).isSel = isSel
      layer.on('click', (e) => {
        L.DomEvent.stopPropagation(e)
        if (modeRef.current === 'pin') { setNewPin({ lat: e.latlng.lat, lng: e.latlng.lng }); return }
        setPinId(null)
        setSelected({ kind: a.kind, id: a.id })
      })
      group.addLayer(layer)
      layersRef.current.set(`${a.kind}:${a.id}`, layer)
    }
    if (!fittedRef.current && group.getLayers().length > 0 && !params.get('focus')) {
      map.fitBounds(group.getBounds(), fitPad())
      fittedRef.current = true
    }
    fitLabels()
  }, [areas, selected, mode, params])

  // Pins: an emoji marker each; tap to open.
  useEffect(() => {
    const g = pinGroupRef.current
    if (!g) return
    g.clearLayers()
    for (const p of pins.data ?? []) {
      const icon = L.divIcon({ className: 'pin-marker', html: `<span><i>${PIN_EMOJI[p.kind] ?? '📍'}</i></span>`, iconSize: [34, 34], iconAnchor: [17, 34] })
      const m = L.marker([p.lat, p.lng], { icon, title: p.title })
      m.on('click', (e) => { L.DomEvent.stopPropagation(e); setSelected(null); setPinId(p.id) })
      g.addLayer(m)
    }
  }, [pins.data])

  // ?pin=<id> from the pins list
  useEffect(() => {
    const id = params.get('pin')
    const p = id ? (pins.data ?? []).find((x) => x.id === id) : null
    if (p && mapRef.current) {
      mapRef.current.setView([p.lat, p.lng], 17)
      fittedRef.current = true
      setPinId(p.id)
      setParams({}, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, pins.data])

  // Pin mode: the next tap on the map places the pin.
  useEffect(() => {
    const map = mapRef.current
    if (!map || mode !== 'pin') return
    const place = (e: L.LeafletMouseEvent) => { setNewPin({ lat: e.latlng.lat, lng: e.latlng.lng }) }
    map.on('click', place)
    map.getContainer().classList.add('placing-pin')
    return () => { map.off('click', place); map.getContainer().classList.remove('placing-pin') }
  }, [mode])

  // Tap empty map to clear the selection.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const clear = () => { if (mode === 'view') { setSelected(null); setPinId(null) } }
    map.on('click', clear)
    return () => { map.off('click', clear) }
  }, [mode])

  // Field names only where they fit: full name close up, just the number further out, nothing when far out.
  function fitLabels() {
    const map = mapRef.current
    if (!map) return
    for (const layer of layersRef.current.values()) {
      const l = layer as L.Polygon & { areaName?: string; isSel?: boolean }
      if (!l.areaName || !l.getTooltip()) continue
      const b = l.getBounds()
      const a = map.latLngToContainerPoint(b.getNorthWest()), z = map.latLngToContainerPoint(b.getSouthEast())
      const x = l as typeof l & { areaSub?: string; areaColour?: string }
      const sub = x.areaSub ?? ''
      const fit = l.isSel ? 'full' : cardFits(l.areaName, sub, Math.abs(z.x - a.x) * 0.9, Math.abs(z.y - a.y) * 0.85)
      if (fit === 'none') { l.closeTooltip(); continue }
      const dot = `<i style="background:${x.areaColour ?? '#fff'}"></i>`
      l.setTooltipContent(fit === 'full'
        ? `<span class="al-n">${dot}${esc(cardName(l.areaName))}</span><span class="al-s">${esc(sub)}</span>`
        : `<span class="al-n">${dot}${esc(shortName(l.areaName))}</span>`)
      if (!l.isTooltipOpen()) l.openTooltip()
    }
  }
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    map.on('zoomend', fitLabels)
    return () => { map.off('zoomend', fitLabels) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Links from other pages: ?focus=field:<id> or ?draw=field:<id>
  useEffect(() => {
    const focus = params.get('focus')
    const draw = params.get('draw')
    if (focus && layersRef.current.has(focus)) {
      const [kind, id] = focus.split(':') as [Kind, string]
      setSelected({ kind, id })
      mapRef.current?.fitBounds(layersRef.current.get(focus)!.getBounds(), { padding: [40, 40], maxZoom: 17 })
      fittedRef.current = true
      setParams({}, { replace: true })
    } else if (draw && isOwner && mapRef.current) {
      const [kind, id] = draw.split(':') as [Kind, string]
      setParams({}, { replace: true })
      startDrawing({ kind, id })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, areas])

  function startDrawing(target: { kind: Kind; id: string } | null) {
    const map = mapRef.current
    if (!map) return
    setSelected(null)
    setDrawTarget(target)
    setMode('drawing')
    map.once('pm:create', (e: { layer: L.Layer }) => {
      const geometry = (e.layer as L.Polygon).toGeoJSON().geometry as Polygon | MultiPolygon
      map.removeLayer(e.layer)
      setPending({ geometry, ha: hectaresFromBoundary(geometry) })
      setMode('assign')
    })
    map.pm.enableDraw('Polygon', { snappable: false, templineStyle: { color: '#ffdd00' }, hintlineStyle: { color: '#ffdd00', dashArray: '5 5' }, pathOptions: { color: '#ffdd00' } })
  }

  function cancelDrawing() {
    const map = mapRef.current
    map?.pm.disableDraw()
    map?.off('pm:create')
    setPending(null)
    setDrawTarget(null)
    setMode('view')
  }

  // Geoman has no public API for these two; they are used widely and wrapped in try/catch.
  type DrawInternals = { Polygon: { _finishShape: () => void; _removeLastVertex: () => void } }
  const drawTool = () => mapRef.current?.pm.Draw as unknown as DrawInternals | undefined
  function finishShape() {
    try { drawTool()?.Polygon._finishShape() } catch { /* not enough corners */ }
  }
  function undoCorner() {
    try { drawTool()?.Polygon._removeLastVertex() } catch { /* nothing to undo */ }
  }

  async function saveBoundary(kind: Kind, id: string, geometry: Boundary | null, hectares?: number) {
    // drawn or moved by hand: tracing the whole farm leaves these alone unless ticked
    const patch: { boundary_geojson: never; hectares?: number; boundary_source: string } = { boundary_geojson: geometry as never, boundary_source: 'manual' }
    if (hectares != null) patch.hectares = hectares
    const { error } = await supabase.from(table(kind)).update(patch).eq('id', id)
    if (error) throw error
    await qc.invalidateQueries({ queryKey: [table(kind)] })
  }

  async function assign(choice: { type: 'new'; kind: Kind; name: string } | { type: 'existing'; kind: Kind; id: string }) {
    if (!pending) return
    setBusy(true)
    setError(null)
    try {
      if (choice.type === 'new') {
        const { data, error } = await supabase.from(table(choice.kind))
          .insert({ farm_id: farmId, name: choice.name, hectares: pending.ha, boundary_geojson: pending.geometry as never })
          .select('id').single()
        if (error) throw error
        await qc.invalidateQueries({ queryKey: [table(choice.kind)] })
        setSelected({ kind: choice.kind, id: data.id })
      } else {
        await saveBoundary(choice.kind, choice.id, pending.geometry, pending.ha)
        setSelected({ kind: choice.kind, id: choice.id })
      }
      setPending(null)
      setDrawTarget(null)
      setMode('view')
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  function startEditing() {
    if (!selected) return
    const layer = layersRef.current.get(`${selected.kind}:${selected.id}`)
    if (!layer) return
    layer.closeTooltip()
    layer.pm.enable({ allowSelfIntersection: false, snappable: false })
    setRemoveDots(false)
    setCutting(false)
    setCutProblem(false)
    thinTol.current = 3
    setMode('editing')
  }

  const editingLayer = () => (selected ? layersRef.current.get(`${selected.kind}:${selected.id}`) : undefined)

  /** Switch between dragging dots and tapping dots to delete them. */
  function toggleRemoveDots() {
    const layer = editingLayer()
    if (!layer) return
    const on = !removeDots
    layer.pm.disable()
    layer.pm.enable({ allowSelfIntersection: false, snappable: false, removeVertexOn: on ? 'click' : 'contextmenu', draggable: !on } as L.PM.EditModeOptions)
    setRemoveDots(on)
  }

  const editOptions = () => ({ allowSelfIntersection: false, snappable: false, removeVertexOn: removeDots ? 'click' : 'contextmenu', draggable: !removeDots } as L.PM.EditModeOptions)

  /** Draw an area inside the field that cannot be used; it becomes a hole, so the hectares only count usable land. */
  function startCut() {
    const map = mapRef.current
    const layer = editingLayer()
    if (!map || !layer) return
    layer.pm.disable()
    setCutProblem(false)
    setCutting(true)
    map.once('pm:create', (e: { layer: L.Layer }) => {
      const ring = ((e.layer as L.Polygon).toGeoJSON().geometry as Polygon).coordinates[0]
      map.removeLayer(e.layer)
      const next = addHole(layer.toGeoJSON().geometry as Polygon | MultiPolygon, ring)
      if (next) layer.setLatLngs(L.GeoJSON.coordsToLatLngs(next.coordinates, next.type === 'Polygon' ? 1 : 2) as L.LatLng[][])
      else setCutProblem(true)
      setCutting(false)
      layer.pm.enable(editOptions())
    })
    map.pm.enableDraw('Polygon', { snappable: false, templineStyle: { color: '#ff7a00' }, hintlineStyle: { color: '#ff7a00', dashArray: '5 5' }, pathOptions: { color: '#ff7a00' } })
  }

  function cancelCut() {
    const map = mapRef.current
    map?.pm.disableDraw()
    map?.off('pm:create')
    setCutting(false)
    editingLayer()?.pm.enable(editOptions())
  }

  /** Drop the extra dots along straight edges, keeping real corners. */
  function fewerDots() {
    const layer = editingLayer()
    if (!layer) return
    type Nested = L.LatLng[] | Nested[]
    const thin = (x: Nested): Nested => (x.length && x[0] instanceof L.LatLng
      ? thinRing(x as L.LatLng[] as Pt[], thinTol.current).map((p) => L.latLng(p.lat, p.lng))
      : (x as Nested[]).map(thin)) as Nested
    layer.pm.disable()
    layer.setLatLngs(thin(layer.getLatLngs() as Nested) as L.LatLng[][])
    thinTol.current = Math.min(thinTol.current * 2, 24)
    layer.pm.enable({ allowSelfIntersection: false, snappable: false, removeVertexOn: removeDots ? 'click' : 'contextmenu', draggable: !removeDots } as L.PM.EditModeOptions)
  }

  async function saveEditing() {
    if (!selected) return
    const layer = layersRef.current.get(`${selected.kind}:${selected.id}`)
    if (!layer) return
    const geometry = layer.toGeoJSON().geometry as Boundary
    setBusy(true)
    try {
      layer.pm.disable()
      await saveBoundary(selected.kind, selected.id, geometry, hectaresFromBoundary(geometry))
      setMode('view')
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }

  function cancelEditing() {
    if (selected) layersRef.current.get(`${selected.kind}:${selected.id}`)?.pm.disable()
    setMode('view') // redraws from saved data
  }

  async function removeOutline() {
    if (!selectedArea || !confirm(t('mapDeleteConfirm', { name: selectedArea.name }))) return
    try {
      await saveBoundary(selectedArea.kind, selectedArea.id, null)
      setSelected(null)
    } catch (e) {
      setError(e)
    }
  }

  function locate() {
    const map = mapRef.current
    if (!map || !okToAsk('location', t('perm_location', { why: t('perm_why_map') }))) return
    map.locate({ setView: true, maxZoom: 16, enableHighAccuracy: true })
    map.once('locationfound', (e: L.LocationEvent) => {
      L.circleMarker(e.latlng, { radius: 8, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(map)
    })
  }

  function fitAll() {
    const g = groupRef.current
    if (g && g.getLayers().length) { mapRef.current?.fitBounds(g.getBounds(), fitPad()); return }
    // No outlines yet: show the switched-on extra layers instead.
    const extra = [...extraRef.current.values()].map((l) => (l as L.GeoJSON).getBounds?.()).filter((b) => b?.isValid())
    if (extra.length) mapRef.current?.fitBounds(extra.reduce((a, b) => a.extend(b)), { padding: [30, 30], maxZoom: 15 })
  }

  const withoutOutline = areas.filter((a) => !a.boundary)
  const targetArea = drawTarget ? areas.find((a) => a.kind === drawTarget.kind && a.id === drawTarget.id) : null

  return (
    <div className={`map-page ${mode === 'view' ? 'with-panel' : ''} ${cutting ? 'cutting' : ''}`}>
      <div ref={mapEl} className="map" />
      {overlay && (
        <div className="overlay-bar">
          <span className="tiny">{t('overlayAligned')}</span>
          <input type="range" min={0.1} max={0.9} step={0.05} value={overlayOpacity} aria-label={t('seeThrough')}
            onChange={(e) => setOverlayOpacity(Number(e.target.value))} />
          <button className="btn small" onClick={() => setOverlayShown(!overlayShown)}>{overlayShown ? '🙈' : '👁'}</button>
          <Link className="btn small" to="/land/align">📐</Link>
          <button className="btn small" onClick={removeOverlay} aria-label={t('close')}>✕</button>
        </div>
      )}

      <div className="map-tools">
        <button className="btn map-btn" onClick={locate}>◎ {t('mapLocate')}</button>
        <button className="btn map-btn" onClick={fitAll}>⤢ {t('mapFitAll')}</button>
        {((mapLayers.data ?? []).length > 0 || isOwner) && (
          <button className={`btn map-btn ${shownLayers.length ? 'on' : ''}`} onClick={() => { setLayersOpen(!layersOpen); setSelected(null); setPinId(null) }}>
            🗺 {t('mapLayers')}{shownLayers.length ? ` (${shownLayers.length})` : ''}
          </button>
        )}
      </div>

      {liveOn && mode === 'view' && (
        <div className={`live-chip ${livePic.data ? '' : 'busy'}`}>
          {livePic.isFetching && !livePic.data ? t('live_loading')
            : livePic.isError ? t('live_failed')
            : livePic.data ? <><b>🛰 {t('live_chip', { date: formatDate(livePic.data.date, lang) })}</b><span>{t('live_hint')}</span></>
            : t('live_none')}
        </div>
      )}

      {layersOpen && mode === 'view' && (
        <div className="map-sheet layer-sheet">
          <div className="card-head"><h2>🗺 {t('mapLayers')}</h2><button className="btn small" onClick={() => setLayersOpen(false)} aria-label={t('close')}>✕</button></div>
          <p className="tiny muted">{t('mapLayersHelp')}</p>
          {(mapLayers.data ?? []).map((row) => (
            <label key={row.key} className="layer-row">
              <input type="checkbox" checked={shownLayers.includes(row.key)} onChange={() => toggleLayer(row.key)} />
              <span className="layer-swatches">{(LEGEND[row.style] ?? []).map((l, i) => <i key={i} style={{ background: l.colour }} className={l.dash ? 'dash' : ''} />)}</span>
              <span>
                <strong>{lang === 'af' && row.name_af ? row.name_af : row.name}</strong>
                {row.note && <span className="tiny muted block">{row.note}</span>}
              </span>
            </label>
          ))}
          {hasWater && (
            <label className="layer-row">
              <input type="checkbox" checked={shownLayers.includes(WATER_LAYER)} onChange={() => toggleLayer(WATER_LAYER)} />
              <span className="layer-swatches"><i style={{ background: '#1565c0' }} /><i style={{ background: '#29b6f6' }} /></span>
              <span><strong>💧 {t('w_layer')}</strong><span className="tiny muted block">{t('w_layerNote')}</span></span>
            </label>
          )}
          {areas.some((a) => a.boundary && !a.isSample) && (
            <label className="layer-row">
              <input type="checkbox" checked={liveOn} onChange={() => toggleLayer(LIVE_LAYER)} />
              <span className="layer-swatches"><i style={{ background: '#6f8f4e' }} /><i style={{ background: '#b9a47a' }} /><i style={{ background: '#3d6b8a' }} /></span>
              <span><strong>🛰 {t('live_layer')}</strong><span className="tiny muted block">{t('live_layerNote')}</span></span>
            </label>
          )}
          {areas.some((a) => a.boundary && !a.isSample) && (
            <label className="layer-row">
              <input type="checkbox" checked={shownLayers.includes(GREEN_LAYER)} onChange={() => toggleLayer(GREEN_LAYER)} />
              <span className="layer-swatches">{[0.15, 0.4, 0.6, 0.85].map((v) => <i key={v} style={{ background: `rgb(${ndviColour(v).join(',')})` }} />)}</span>
              <span><strong>🌱 {t('chh_layer')}</strong><span className="tiny muted block">{t('chh_layerNote')}</span></span>
            </label>
          )}
          {isOwner && areas.some((a) => a.boundary && !a.isSample) && (
            <div className="geo-make">
              <button className="btn small" disabled={!!greenBusy && /…$/.test(greenBusy)} onClick={() => void updateAllGreenness()}>🛰 {t('chh_updateAll')}</button>
              {greenBusy && <p className="tiny">{greenBusy}</p>}
            </div>
          )}
          {mapLayers.data?.[0]?.source && <p className="tiny muted">{t('mapLayersSource')}: {mapLayers.data[0].source}</p>}
          {isOwner && (
            <div className="geo-make">
              {!(mapLayers.data ?? []).length && <p className="tiny">{t('gl_intro')}</p>}
              <button className={`btn ${(mapLayers.data ?? []).length ? 'small' : 'primary'}`} disabled={!!geoBusy} onClick={() => void makeGeoLayers()}>
                💧 {geoBusy ? t(`gl_${geoBusy}`) : (mapLayers.data ?? []).length ? t('gl_redo') : t('gl_make')}
              </button>
              {geoMsg && <p className="tiny">{geoMsg}</p>}
            </div>
          )}
        </div>
      )}

      {mode === 'view' && !selectedArea && !selectedPin && !layersOpen && (
        <div className="map-bottom" ref={bottomRef}>
        {!greenOn && <MapSummary areas={areas} greens={greens.data} />}
        {greenOn && (
        <div className="green-card">
          {days.length > 1 && (
            <div className="gd-slider">
              <div className="gd-head">
                <button type="button" className="gd-step" disabled={showIdx <= 0} onClick={() => setSlide(Math.max(0, showIdx - 1))} aria-label={t('map_dayEarlier')}>‹</button>
                <b>🛰 {formatDate(days[showIdx].date, lang)}</b>
                <button type="button" className="gd-step" disabled={showIdx >= days.length - 1} onClick={() => setSlide(Math.min(days.length - 1, showIdx + 1))} aria-label={t('map_dayLater')}>›</button>
              </div>
              <input type="range" min={0} max={days.length - 1} step={1} value={showIdx} aria-label={t('map_dayPick')}
                onChange={(e) => setSlide(Number(e.target.value))} />
              <div className="gd-ends tiny"><span>{formatDate(days[0].date, lang)}</span><span>{t('map_dayNewest')}</span></div>
            </div>
          )}
          {farmPic.isFetching && <p className="tiny">🛰 {t('chh_picLoading')}</p>}
          {farmPic.isError && <p className="tiny">{t('ch_failed', { msg: String((farmPic.error as Error)?.message ?? '') })}</p>}
          {farmPic.data === null && !farmPic.isFetching && <p className="tiny">{t(picDay ? 'map_dayCloudy' : 'ch_none')}</p>}
          {farmPic.data && (
            <>
              <div className="segmented" role="group">
                <button type="button" className={greenView === 'green' ? 'on' : ''} onClick={() => setView('green')}>{t('chh_viewGreen')}</button>
                <button type="button" className={greenView === 'patch' ? 'on' : ''} onClick={() => setView('patch')}>{t('chh_viewPatch')}</button>
              </div>
              <p className="tiny green-legend">
                {greenView === 'green'
                  ? <>{[0.15, 0.4, 0.6, 0.85].map((v) => <i key={v} className="ch-swatch" style={{ background: `rgb(${ndviColour(v).join(',')})` }} />)} {t('chh_legendGreen')}</>
                  : (['weaker', 'same', 'stronger'] as const).map((k) => <span key={k} className="nowrap"><i className="ch-swatch" style={{ background: `rgb(${PATCH_COLOURS[k].join(',')})` }} />{t(`chh_p_${k}`)} </span>)}
              </p>
              {farmPic.data.date !== days[showIdx]?.date && <p className="tiny muted">{t('chh_picDate', { date: formatDate(farmPic.data.date, lang) })}</p>}
            </>
          )}
          {dayHealth && dayHealth.ha > 0 && (
            <div className="gd-health"><b className="tiny">{t('map_health')}</b><HealthBar health={dayHealth} /></div>
          )}
        </div>
        )}
        {!greenOn && <div className="map-sheet compact">
          <div className="btn-row">
            {isOwner && <button className="btn primary" onClick={() => startDrawing(null)}>✎ {t('mapDraw')}</button>}
            <button className={`btn ${isOwner ? '' : 'primary'}`} onClick={() => { setNewPin(null); setMode('pin') }}>📍 {t('pinAdd')}</button>
          </div>
          <p className="tiny muted">{t('mapAttribution')}</p>
        </div>}
        </div>
      )}

      {mode === 'pin' && !newPin && (
        <div className="map-sheet">
          <p>{t('pinPlaceHelp')}</p>
          <div className="btn-row">
            <button className="btn" onClick={() => setMode('view')}>{t('cancel')}</button>
            <button className="btn" onClick={() => {
              if (!okToAsk('location', t('perm_location', { why: t('perm_why_point') }))) return
              mapRef.current?.locate({ enableHighAccuracy: true })
              mapRef.current?.once('locationfound', (e: L.LocationEvent) => { mapRef.current?.setView(e.latlng, 17); setNewPin({ lat: e.latlng.lat, lng: e.latlng.lng }) })
            }}>◎ {t('pinHere')}</button>
          </div>
        </div>
      )}
      {mode === 'pin' && newPin && (
        <PinForm at={newPin} onCancel={() => { setNewPin(null); setMode('view') }} onDone={(id) => { setNewPin(null); setMode('view'); setPinId(id) }} />
      )}
      {mode === 'view' && selectedPin && !selectedArea && <PinDetails pin={selectedPin} onClose={() => setPinId(null)} />}

      {mode === 'drawing' && (
        <div className="map-sheet">
          {targetArea && <p><strong>{targetArea.name}</strong></p>}
          <p>{t('mapDrawHelp')}</p>
          <div className="btn-row">
            <button className="btn" onClick={undoCorner}>↶</button>
            <button className="btn" onClick={cancelDrawing}>{t('cancel')}</button>
            <button className="btn primary" onClick={finishShape}>✓ {t('save')}</button>
          </div>
        </div>
      )}

      {mode === 'assign' && pending && (
        <AssignSheet
          ha={formatHa(pending.ha, lang)}
          target={targetArea ?? null}
          withoutOutline={withoutOutline}
          suggested={(() => {
            const ring = (pending.geometry.type === 'Polygon' ? pending.geometry.coordinates[0] : pending.geometry.coordinates[0][0]) as [number, number][]
            return labelSpots.find((l) => insideRing([l.lng, l.lat], ring)) ?? null
          })()}
          busy={busy}
          onAssign={assign}
          onCancel={cancelDrawing}
        />
      )}

      {mode === 'editing' && cutting && (
        <div className="map-sheet">
          <p>{t('map_cutHelp')}</p>
          <div className="btn-row">
            <button className="btn" onClick={undoCorner}>↶</button>
            <button className="btn" onClick={cancelCut}>{t('cancel')}</button>
            <button className="btn primary" onClick={finishShape}>✓ {t('map_cutDone')}</button>
          </div>
        </div>
      )}

      {mode === 'editing' && !cutting && (
        <div className="map-sheet">
          <p>{removeDots ? t('map_removeDotsHelp') : t('mapEditHelp')}</p>
          <div className="btn-row">
            <button className={`btn ${removeDots ? 'primary' : ''}`} aria-pressed={removeDots} onClick={toggleRemoveDots}>{removeDots ? t('map_removeDotsDone') : `🗑 ${t('map_removeDots')}`}</button>
            <button className="btn" onClick={fewerDots}>✂️ {t('map_fewerDots')}</button>
          </div>
          <button className="btn" onClick={startCut}>⭕ {t('map_cutOut')}</button>
          {cutProblem && <p className="warn-text small">{t('map_cutOutside')}</p>}
          <div className="btn-row">
            <button className="btn" onClick={cancelEditing}>{t('cancel')}</button>
            <button className="btn primary" disabled={busy} onClick={saveEditing}>{busy ? t('saving') : t('save')}</button>
          </div>
        </div>
      )}

      {mode === 'view' && selectedArea && (
        <div className="map-sheet">
          <div className="row">
            <div className="grow">
              <h2>{selectedArea.name} <SampleBadge show={selectedArea.isSample} /></h2>
              <div className="muted">
                {selectedArea.kind === 'field' ? t('field') : t('camp')} · {formatHa(selectedArea.hectares, lang)}
                {selectedArea.kind === 'field' && ` · ${selectedArea.crop ? w(selectedArea.crop) : t('noCrop')}`}
              </div>
              {selectedArea.boundary && (
                <div className="small muted">{t('mapAreaFromOutline')}: {formatHa(hectaresFromBoundary(selectedArea.boundary), lang)}</div>
              )}
              {greens.data?.get(selectedArea.id) && (
                <div className="small muted">🌱 {t('chh_tip', { v: formatNumber(greens.data.get(selectedArea.id)!.ndvi, 2, lang), date: formatDate(greens.data.get(selectedArea.id)!.date, lang) })}</div>
              )}
            </div>
            <button className="btn small" onClick={() => setSelected(null)} aria-label={t('close')}>✕</button>
          </div>
          <div className="btn-row">
            <Link className="btn primary" to={`/land/${selectedArea.kind}/${selectedArea.id}`}>{t('mapOpenDetails')}</Link>
            {isOwner && <button className="btn" onClick={startEditing}>{t('mapEditOutline')}</button>}
            {isOwner && <button className="btn danger" onClick={removeOutline}>{t('mapDeleteOutline')}</button>}
          </div>
        </div>
      )}
      {error != null && <div className="map-error"><ErrorText error={error} /></div>}
      {mode === 'view' && <MapSidePanel areas={areas} selected={selected} onPick={(kind, id) => {
        const layer = layersRef.current.get(`${kind}:${id}`)
        setPinId(null); setLayersOpen(false); setSelected({ kind, id })
        if (layer) mapRef.current?.fitBounds(layer.getBounds(), { padding: [60, 60], maxZoom: 17 })
      }} />}
    </div>
  )
}

const CROP_EMOJI: Record<string, string> = { wheat: '🌾', barley: '🌾', oats: '🌾', canola: '🌼', lupins: '🫘', lucerne: '🌿' }
const cap = (x: string) => (x ? x[0].toUpperCase() + x.slice(1) : x)
const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))

/** "13a" on an old map is "Land 13a – Name" in the app; names also match whole. */
function sameArea(name: string, label: string) {
  const n = name.trim().toLowerCase()
  const l = label.trim().toLowerCase().replace(/^(land|kamp|camp)\s+/, '')
  if (!l) return false
  if (n === label.trim().toLowerCase()) return true
  const num = n.match(/^(?:land|kamp|camp)?\s*(\d+[a-z]?)\b/)
  return (num && num[1] === l) || n.split(/\s+[–-]\s+/)[1]?.trim() === l
}

function AssignSheet({ ha, target, withoutOutline, suggested, busy, onAssign, onCancel }: {
  ha: string
  target: Area | null
  withoutOutline: Area[]
  /** A name read off the old map photo that lies inside the drawn outline. */
  suggested: { name: string; kind: Kind } | null
  busy: boolean
  onAssign: (c: { type: 'new'; kind: Kind; name: string } | { type: 'existing'; kind: Kind; id: string }) => void
  onCancel: () => void
}) {
  const { t } = useI18n()
  // The area with the name read inside the outline, else a new one with that name, else the first without an outline.
  const match = suggested ? withoutOutline.find((a) => sameArea(a.name, suggested.name)) : undefined
  const [choice, setChoice] = useState<string>(target ? `${target.kind}:${target.id}`
    : match ? `${match.kind}:${match.id}`
      : suggested ? (suggested.kind === 'camp' ? 'new-camp' : 'new-field')
        : withoutOutline[0] ? `${withoutOutline[0].kind}:${withoutOutline[0].id}` : 'new-field')
  const [name, setName] = useState(suggested && !match ? suggested.name : '')

  function submit() {
    if (choice === 'new-field' || choice === 'new-camp') {
      if (!name.trim()) return
      onAssign({ type: 'new', kind: choice === 'new-field' ? 'field' : 'camp', name: name.trim() })
    } else {
      const [kind, id] = choice.split(':') as [Kind, string]
      onAssign({ type: 'existing', kind, id })
    }
  }

  return (
    <div className="map-sheet stack">
      <h2>{t('mapAssignTitle')}</h2>
      <p>{t('mapAssignArea')}: <strong>{ha}</strong></p>
      {suggested && !target && <p className="small notice">📖 {t('mapReadName', { name: suggested.name })}</p>}
      {target ? <p><strong>{target.name}</strong></p> : (
        <>
          <label>
            {t('mapChoose')}
            <select value={choice} onChange={(e) => setChoice(e.target.value)}>
              {withoutOutline.length > 0 && (
                <optgroup label={t('mapExisting')}>
                  {withoutOutline.map((a) => (
                    <option key={`${a.kind}:${a.id}`} value={`${a.kind}:${a.id}`}>
                      {a.kind === 'field' ? t('field') : t('camp')}: {a.name}
                    </option>
                  ))}
                </optgroup>
              )}
              <option value="new-field">+ {t('mapNewField')}</option>
              <option value="new-camp">+ {t('mapNewCamp')}</option>
            </select>
          </label>
          {(choice === 'new-field' || choice === 'new-camp') && (
            <label>{t('name')}<input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label>
          )}
        </>
      )}
      <div className="btn-row">
        <button className="btn" onClick={onCancel}>{t('cancel')}</button>
        <button className="btn primary" disabled={busy} onClick={submit}>{busy ? t('saving') : t('save')}</button>
      </div>
    </div>
  )
}
