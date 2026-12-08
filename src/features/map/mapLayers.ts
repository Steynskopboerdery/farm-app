import { useQuery } from '@tanstack/react-query'
import type { Feature, FeatureCollection } from 'geojson'
import L from './leafletGlobal'
import { useFarmId } from '../../farm/FarmProvider'
import { supabase, type Tables } from '../../lib/supabase'

/**
 * Extra map layers for a farm (geology, drainage, contours, groundwater targets, ...), stored as GeoJSON in
 * `map_layers`. Each has a `style` that says how to draw it, so any farm can get the same layers later.
 */
export type MapLayerRow = Tables<'map_layers'>

export function useMapLayers() {
  const farmId = useFarmId()
  return useQuery({
    queryKey: ['map_layers', farmId],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from('map_layers').select('*').eq('farm_id', farmId).is('deleted_at', null).order('sort')
      if (error) throw error
      return data
    },
  })
}

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** Rock unit colours: older Ceres (more sandstone) warm, younger Bidouw (mostly shale) grey-green. */
const UNIT_COLOURS: Record<string, string> = {
  'Ceres Subgroup': '#d9a441',
  'Bidouw Subgroup': '#7f9a6b',
  'Bredasdorp Group': '#f2e394',
  'Traka Subgroup': '#a6a6a6',
}
const unitColour = (u: string) => UNIT_COLOURS[u] ?? '#c58bd6'

/** What each rock unit means for water, in plain words. */
const UNIT_INFO: Record<string, [string, string]> = {
  'Ceres Subgroup': [
    'Older Bokkeveld rock: shale with more and thicker sandstone beds. The sandstone beds break and hold water better than shale.',
    'Ouer Bokkeveld-rots: skalie met meer en dikker sandsteenlae. Die sandsteen breek en hou water beter as skalie.',
  ],
  'Bidouw Subgroup': [
    'Younger Bokkeveld rock: mostly shale and mudstone with thin sandstone beds. Water mainly in cracks; can be brackish.',
    'Jonger Bokkeveld-rots: meestal skalie en moddersteen met dun sandsteenlae. Water veral in krake; kan brak wees.',
  ],
  'Bredasdorp Group': [
    'Young limestone and sand south of the farm.',
    'Jong kalksteen en sand suid van die plaas.',
  ],
}

/** Colours shown in the legend for each style. */
export const LEGEND: Record<string, { colour: string; dash?: boolean }[]> = {
  targets: [{ colour: '#1565c0' }],
  geology: [{ colour: UNIT_COLOURS['Ceres Subgroup'] }, { colour: UNIT_COLOURS['Bidouw Subgroup'] }, { colour: '#e65100', dash: true }],
  drainage: [{ colour: '#29b6f6' }],
  wet: [{ colour: '#00bfa5' }],
  ridges: [{ colour: '#8d6e63' }],
  contours: [{ colour: '#ffe082' }],
  heights: [{ colour: '#e53935' }, { colour: '#1e88e5' }],
  field_labels: [{ colour: '#ffffff' }],
}

/** Builds the Leaflet layer for one stored layer. */
export function buildLayer(row: MapLayerRow, af: boolean): L.Layer {
  const data = row.geojson as unknown as FeatureCollection
  const p = (f: Feature | undefined) => (f?.properties ?? {}) as Record<string, unknown>
  switch (row.style) {
    case 'targets':
      return L.geoJSON(data, {
        pointToLayer: (f, ll) => L.marker(ll, {
          icon: L.divIcon({ className: 'geo-target', html: `<span>${esc(p(f).rank)}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] }),
          zIndexOffset: 500,
        }),
        onEachFeature: (f, l) => {
          const q = p(f)
          const title = af && q.title_af ? q.title_af : q.title, why = af && q.why_af ? q.why_af : q.why
          l.bindPopup(`<strong>${esc(q.rank)}. ${esc(title)}</strong><p>${esc(why)}</p>`, { maxWidth: 280 })
        },
      })
    case 'geology':
      return L.geoJSON(data, { pane: 'geo',
        style: (f) => {
          const q = p(f)
          if (q.kind === 'unit') { const col = UNIT_COLOURS[String(q.unit)] ?? (typeof q.colour === 'string' && /^#[0-9a-f]{3,8}$/i.test(q.colour) ? q.colour : unitColour(String(q.unit))); return { color: col, weight: 1, opacity: 0.5, fillColor: col, fillOpacity: 0.28 } }
          if (q.kind === 'fold_axis') return { color: '#d50000', weight: 3, dashArray: '12 6 2 6' }
          return { color: '#e65100', weight: 3, dashArray: '8 6' }
        },
        onEachFeature: (f, l) => {
          const q = p(f)
          const label = q.kind === 'unit' ? String(q.unit)
            : q.kind === 'fold_axis' ? (af ? 'Plooias (afgelei, antiklien)' : 'Fold axis (inferred, anticline)')
              : (af ? 'Grens tussen Ceres en Bidouw' : 'Ceres / Bidouw boundary')
          const info = q.kind === 'unit' ? UNIT_INFO[String(q.unit)]?.[af ? 1 : 0] ?? ([q.lith, q.descrip].filter(Boolean).join('. ') || undefined) : q.kind === 'fold_axis'
            ? (af ? 'Die lae buig hier op (antiklien). Rots langs ’n plooias is dikwels meer gebreek.' : 'The rock layers arch up here (anticline). Rock along a fold axis is often more broken.')
            : (af ? 'Akkuraat tot ongeveer 0,5–1 km.' : 'Accurate to roughly 0.5–1 km.')
          l.bindPopup(`<strong>${esc(label)}</strong>${info ? `<p>${esc(info)}</p>` : ''}`, { maxWidth: 280 })
        },
      })
    case 'drainage':
      return L.geoJSON(data, { pane: 'geo',
        interactive: false,
        style: (f) => ({ color: '#29b6f6', weight: p(f).m ? Math.min(6, 2 + Number(p(f).ha) / 1200) : 1.2, opacity: 0.9 }),
      })
    case 'wet':
      return L.geoJSON(data, { pane: 'geo', interactive: false, style: { color: '#00bfa5', weight: 1, fillColor: '#00bfa5', fillOpacity: 0.35 } })
    case 'ridges':
      return L.geoJSON(data, { pane: 'geo', interactive: false, style: { color: '#8d6e63', weight: 1, fillColor: '#a1887f', fillOpacity: 0.35, dashArray: '3 3' } })
    case 'contours':
      return L.geoJSON(data, { pane: 'geo',
        style: (f) => ({ color: '#ffe082', weight: p(f).i ? 1.8 : 0.8, opacity: p(f).i ? 0.9 : 0.6 }),
        onEachFeature: (f, l) => l.bindTooltip(`${esc(p(f).e)} m`, { sticky: true }),
      })
    case 'heights':
      return L.geoJSON(data, {
        pointToLayer: (f, ll) => {
          const high = p(f).kind === 'high'
          return L.marker(ll, { icon: L.divIcon({ className: `geo-height ${high ? 'high' : 'low'}`, html: `${high ? '▲' : '▼'} ${esc(p(f).elev)} m`, iconSize: [70, 20], iconAnchor: [35, 10] }) })
        },
      })
    case 'field_labels':
      return L.geoJSON(data, {
        pointToLayer: (f, ll) => L.marker(ll, { interactive: false, icon: L.divIcon({ className: 'geo-field', html: esc(p(f).no), iconSize: [36, 18], iconAnchor: [18, 9] }) }),
      })
    default:
      return L.geoJSON(data, { style: { color: '#ffffff', weight: 2 } })
  }
}

const KEY = (farmId: string) => `farmplans.layers.${farmId}`
export function loadShownLayers(farmId: string): string[] {
  try { return JSON.parse(localStorage.getItem(KEY(farmId)) ?? '[]') as string[] } catch { return [] }
}
export function saveShownLayers(farmId: string, keys: string[]) {
  try { localStorage.setItem(KEY(farmId), JSON.stringify(keys)) } catch { /* private mode */ }
}
