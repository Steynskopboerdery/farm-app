import L from '../map/leafletGlobal'
import { PIPE_COLOUR, POINT_EMOJI, STORAGE, type PointKind, type WaterCheck, type WaterPipe, type WaterPoint } from '../../lib/water'

export const WATER_LAYER = 'water_network'

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

/** Pipes and water points as one switchable layer on the main map. Tapping a point opens it on the Water page. */
export function buildWaterLayer(points: WaterPoint[], pipes: WaterPipe[], latest: Map<string, WaterCheck>, open: (pointId: string) => void, label: (kind: string) => string) {
  const g = L.layerGroup()
  for (const p of pipes) {
    L.geoJSON(p.line as never, { style: { color: PIPE_COLOUR[p.kind] ?? '#1565c0', weight: Math.min(7, 2 + (p.diameter_mm ?? 25) / 25), opacity: 0.9 } })
      .bindTooltip(esc(p.name || label(`w_p_${p.kind}`)), { sticky: true })
      .addTo(g)
  }
  for (const p of points) {
    const c = latest.get(p.id)
    const warn = c && (c.status === 'broken' || c.status === 'dry' || c.status === 'low')
    const level = STORAGE.includes(p.kind as PointKind) && c?.level_pct != null ? ` · ${c.level_pct}%` : ''
    L.marker([p.lat, p.lng], {
      icon: L.divIcon({ className: `water-pin small${warn ? ' warn' : ''}`, html: `<span>${POINT_EMOJI[p.kind as PointKind] ?? '📍'}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] }),
      title: p.name,
    }).bindTooltip(`${esc(p.name)}${level}`, { direction: 'top', offset: [0, -12] })
      .on('click', () => open(p.id))
      .addTo(g)
  }
  return g
}
