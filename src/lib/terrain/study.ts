// The farm desk study: from a height grid, the field outlines and (if found) the rock map, works out contours,
// drainage lines, wet valley floors, ridges, high and low points, field numbers and the five likeliest
// groundwater spots. Pure maths, so it runs on the phone and is tested without the internet.
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson'
import {
  binary, cellMetres, fillHoles, flow, isolines, meanFilter, outline, paintRing, regions, simplify, smooth,
  squareFilter, toLngLat, type Grid, type Pt,
} from './grid'

export interface StudyArea { name: string; hectares?: number | null; boundary: Polygon | MultiPolygon }
export interface RockUnit { name: string; lith?: string; descrip?: string; colour?: string; geometry: Polygon | MultiPolygon }

export interface Study {
  contours: FeatureCollection
  drainage: FeatureCollection
  wet: FeatureCollection
  ridges: FeatureCollection
  heights: FeatureCollection
  targets: FeatureCollection
  fields: FeatureCollection
  geology: FeatureCollection | null
}

const fc = (features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features })
const polys = (b: Polygon | MultiPolygon) => (b.type === 'Polygon' ? [b.coordinates] : b.coordinates)

/** Area-weighted centre of a field's biggest part. */
function centre(b: Polygon | MultiPolygon): [number, number] {
  const ring = polys(b).map((p) => p[0]).sort((a, c) => c.length - a.length)[0]
  let a = 0, x = 0, y = 0
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[(i + 1) % ring.length]
    const k = x1 * y2 - x2 * y1
    a += k; x += (x1 + x2) * k; y += (y1 + y2) * k
  }
  if (Math.abs(a) < 1e-14) return [ring[0][0], ring[0][1]]
  return [Math.round((x / (3 * a)) * 1e5) / 1e5, Math.round((y / (3 * a)) * 1e5) / 1e5]
}

/** Short label: "Land 7 – Sem" → "7", "Camp 3b" → "3b", otherwise the name itself. */
export function shortNo(name: string): string {
  const m = name.match(/^(?:land|camp|kamp|field|veld)?\s*(\d+\s*[a-z]?)\b/i)
  if (m) return m[1].replace(/\s/g, '')
  const n = name.split(/\s[–-]\s/)[0]
  return n.length > 12 ? `${n.slice(0, 11).trim()}…` : n
}
const shortName = (name: string) => name.split(/\s[–-]\s/)[0]

const round10 = (v: number) => Math.round(v / 10) * 10
const round50 = (v: number) => Math.round(v / 50) * 50

export function runStudy(g: Grid, areas: StudyArea[], rocks: RockUnit[] = []): Study {
  const { w, h } = g
  const { dx, dy } = cellMetres(g)
  const cellHa = (dx * dy) / 1e4
  const N = w * h

  // fields, farm area (fields with the gaps between them filled, plus ~150 m) and the drawing box (+700 m)
  const inField = new Uint8Array(N)
  for (const a of areas) for (const p of polys(a.boundary)) paintRing(g, inField, p[0])
  let farm = binary(binary(inField, w, h, 'grow', 9), w, h, 'shrink', 9)
  farm = binary(fillHoles(farm, w, h), w, h, 'grow', 11)
  let rMin = h, rMax = 0, cMin = w, cMax = 0
  for (let i = 0; i < N; i++) if (inField[i]) { const r = Math.floor(i / w), c = i % w; rMin = Math.min(rMin, r); rMax = Math.max(rMax, r); cMin = Math.min(cMin, c); cMax = Math.max(cMax, c) }
  if (rMin > rMax) throw new Error('no-fields')
  const pr = Math.round(700 / dy), pc = Math.round(700 / dx)
  const R0 = Math.max(0, rMin - pr), R1 = Math.min(h - 1, rMax + pr), C0 = Math.max(0, cMin - pc), C1 = Math.min(w - 1, cMax + pc)
  const inBox = (r: number, c: number) => r >= R0 && r <= R1 && c >= C0 && c <= C1
  const ll = (p: Pt) => toLngLat(g, p)

  const zs = smooth(g.z, w, h, 1)

  // contours every 10 m (thick every 50 m) inside the drawing box
  const bw = C1 - C0 + 1, bh = R1 - R0 + 1
  const sub = new Float32Array(bw * bh)
  for (let r = 0; r < bh; r++) for (let c = 0; c < bw; c++) sub[r * bw + c] = zs[(r + R0) * w + c + C0]
  let lo = Infinity, hi = -Infinity
  for (const v of sub) { lo = Math.min(lo, v); hi = Math.max(hi, v) }
  const contours: Feature[] = []
  for (let e = Math.floor(lo / 10) * 10 + 10; e <= hi; e += 10) {
    for (const line of isolines(sub, bw, bh, e)) {
      const s = simplify(line, 0.7)
      if (s.length < 3) continue
      contours.push({ type: 'Feature', properties: { e, i: e % 50 === 0 }, geometry: { type: 'LineString', coordinates: s.map(([x, y]) => ll([x + C0, y + R0])) } })
    }
  }

  // where water runs
  const { down, acc } = flow(g.z, w, h, dx, dy)
  const ha = (i: number) => acc[i] * cellHa
  const STREAM = 6
  const stream = Uint8Array.from(acc, (a) => (a * cellHa >= STREAM ? 1 : 0))
  const inflow = new Uint8Array(N)
  for (let i = 0; i < N; i++) if (stream[i] && down[i] >= 0) inflow[down[i]]++
  const visited = new Uint8Array(N)
  const drainage: Feature[] = []
  for (let s = 0; s < N; s++) {
    if (!stream[s] || inflow[s]) continue
    const path = [s]; visited[s] = 1
    for (;;) {
      const d = down[path[path.length - 1]]
      if (d < 0) break
      path.push(d)
      if (visited[d]) break
      visited[d] = 1
    }
    let piece: number[] = []
    const flush = () => {
      if (piece.length >= 2) {
        const a = Math.round(ha(piece[piece.length - 1]))
        const pts = simplify(piece.map((i) => [i % w, Math.floor(i / w)] as Pt), 0.7)
        drainage.push({ type: 'Feature', properties: { ha: a, m: a >= 60 }, geometry: { type: 'LineString', coordinates: pts.map(ll) } })
      }
      piece = []
    }
    for (const i of path) { if (inBox(Math.floor(i / w), i % w)) piece.push(i); else flush() }
    flush()
  }

  // slope (percent), wet valley floors and ridges
  const slope = new Float32Array(N)
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const gx = (zs[r * w + Math.min(w - 1, c + 1)] - zs[r * w + Math.max(0, c - 1)]) / (dx * (c > 0 && c < w - 1 ? 2 : 1))
    const gy = (zs[Math.min(h - 1, r + 1) * w + c] - zs[Math.max(0, r - 1) * w + c]) / (dy * (r > 0 && r < h - 1 ? 2 : 1))
    slope[r * w + c] = Math.hypot(gx, gy) * 100
  }
  const boxMask = (f: (i: number) => boolean) => { const m = new Uint8Array(N); for (let r = R0; r <= R1; r++) for (let c = C0; c <= C1; c++) if (f(r * w + c)) m[r * w + c] = 1; return m }
  const open = (m: Uint8Array) => binary(binary(m, w, h, 'shrink', 3), w, h, 'grow', 3)
  const shapes = (mask: Uint8Array, minHa: number): Feature[] => regions(mask, w, h)
    .filter((cells) => cells.length * cellHa >= minHa)
    .map((cells) => {
      const ring = simplify(outline(cells, w), 0.6).map(ll)
      if (ring.length && (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])) ring.push(ring[0])
      return { type: 'Feature', properties: { ha: Math.round(cells.length * cellHa * 10) / 10 }, geometry: { type: 'Polygon', coordinates: [ring] } } as Feature
    })
    .filter((f) => ((f.geometry as Polygon).coordinates[0].length >= 4))
  const wetSeed = boxMask((i) => slope[i] < 4 && ha(i) >= 10)
  const wetGrown = binary(wetSeed, w, h, 'grow', 3)
  const wet = shapes(open(boxMask((i) => wetGrown[i] === 1 && slope[i] < 5.5)), 1)
  const mean = meanFilter(zs, w, h, 17)
  const ridgeMask = open(boxMask((i) => zs[i] - mean[i] >= 8))
  const ridges = shapes(ridgeMask, 1)

  // high points (tops of hills inside the box) and the low point where the biggest stream leaves the farm
  const mx = squareFilter(zs, w, h, 25, 'max')
  const peaks: { e: number; i: number }[] = []
  for (let r = R0 + 3; r <= R1 - 3; r++) for (let c = C0 + 3; c <= C1 - 3; c++) { const i = r * w + c; if (zs[i] === mx[i]) peaks.push({ e: g.z[i], i }) }
  peaks.sort((a, b) => b.e - a.e)
  const point = (i: number) => ({ type: 'Point' as const, coordinates: ll([i % w, Math.floor(i / w)]) })
  const heights: Feature[] = peaks.slice(0, 8).map((p) => ({ type: 'Feature', properties: { elev: Math.round(p.e), kind: 'high' }, geometry: point(p.i) }))
  const farmEdge = binary(farm, w, h, 'shrink', 3)
  let low = -1
  for (let i = 0; i < N; i++) if (farm[i] && !farmEdge[i] && stream[i] && (low < 0 || acc[i] > acc[low])) low = i
  if (low >= 0) heights.push({ type: 'Feature', properties: { elev: Math.round(g.z[low]), kind: 'low' }, geometry: point(low) })

  // rock map: which unit a point is on, and how far to the nearest boundary between two units
  const toM = ([lng, lat]: number[]): Pt => [(lng - g.west) / g.dLng * dx, (g.north - lat) / g.dLat * dy]
  const contacts: [Pt, Pt][] = []
  const box = { w: g.west + C0 * g.dLng, e: g.west + (C1 + 1) * g.dLng, n: g.north - R0 * g.dLat, s: g.north - (R1 + 1) * g.dLat }
  const inLL = ([lng, lat]: number[]) => lng > box.w - 0.03 && lng < box.e + 0.03 && lat < box.n + 0.03 && lat > box.s - 0.03
  for (const u of rocks) for (const p of polys(u.geometry)) for (const ring of p) for (let k = 1; k < ring.length; k++) {
    if (inLL(ring[k - 1]) && inLL(ring[k])) contacts.push([toM(ring[k - 1]), toM(ring[k])])
  }
  const distContact = (q: Pt) => {
    let best = Infinity
    for (const [a, b] of contacts) {
      const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy
      const t = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * vx + (q[1] - a[1]) * vy) / L2)) : 0
      best = Math.min(best, Math.hypot(q[0] - a[0] - t * vx, q[1] - a[1] - t * vy))
    }
    return best
  }
  const inside = (pt: number[], ring: number[][]) => {
    let o = false
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j]
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) o = !o
    }
    return o
  }
  const unitAt = (pt: number[]) => rocks.find((u) => polys(u.geometry).some(([outer, ...holes]) => inside(pt, outer) && !holes.some((hh) => inside(pt, hh))))

  // ridge distance (metres) by a two-pass chamfer transform
  const rd = new Float32Array(N).fill(Infinity)
  for (let i = 0; i < N; i++) if (ridgeMask[i]) rd[i] = 0
  const diag = Math.hypot(dx, dy)
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const i = r * w + c
    if (c > 0) rd[i] = Math.min(rd[i], rd[i - 1] + dx)
    if (r > 0) { rd[i] = Math.min(rd[i], rd[i - w] + dy); if (c > 0) rd[i] = Math.min(rd[i], rd[i - w - 1] + diag); if (c < w - 1) rd[i] = Math.min(rd[i], rd[i - w + 1] + diag) }
  }
  for (let r = h - 1; r >= 0; r--) for (let c = w - 1; c >= 0; c--) {
    const i = r * w + c
    if (c < w - 1) rd[i] = Math.min(rd[i], rd[i + 1] + dx)
    if (r < h - 1) { rd[i] = Math.min(rd[i], rd[i + w] + dy); if (c < w - 1) rd[i] = Math.min(rd[i], rd[i + w + 1] + diag); if (c > 0) rd[i] = Math.min(rd[i], rd[i + w - 1] + diag) }
  }

  // groundwater spots: stream cells on the farm, scored on catchment, junctions, rock boundaries, ridges and flat ground
  const centres = areas.map((a) => ({ name: shortName(a.name), c: centre(a.boundary) }))
  const near = (lng: number, lat: number) => centres
    .map((f) => ({ ...f, d: Math.hypot((f.c[0] - lng) / g.dLng * dx, (f.c[1] - lat) / g.dLat * dy) }))
    .sort((a, b) => a.d - b.d)
  type Cand = { score: number; i: number; junction: boolean; dc: number }
  const cands: Cand[] = []
  for (let i = 0; i < N; i++) {
    if (!stream[i] || !farm[i] || ha(i) < 20) continue
    const r = Math.floor(i / w), c = i % w
    let bigIn = 0
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const rr = r + a, cc = c + b, j = rr * w + cc
      if ((a || b) && rr >= 0 && rr < h && cc >= 0 && cc < w && down[j] === i && ha(j) >= 8) bigIn++
    }
    const dc = contacts.length ? distContact([c * dx + dx / 2, r * dy + dy / 2]) : Infinity
    let score = Math.log10(ha(i)) * 2
    if (bigIn >= 2) score += 1.2
    score += 1.5 * Math.max(0, 1 - dc / 900)
    score += 0.8 * Math.max(0, 1 - rd[i] / 400)
    if (slope[i] < 4) score += 0.5
    cands.push({ score, i, junction: bigIn >= 2, dc })
  }
  cands.sort((a, b) => b.score - a.score)
  const picked: Cand[] = []
  for (const cd of cands) {
    const r = Math.floor(cd.i / w), c = cd.i % w
    if (picked.every((p) => Math.hypot((Math.floor(p.i / w) - r) * dy, ((p.i % w) - c) * dx) > 750)) picked.push(cd)
    if (picked.length === 5) break
  }
  const valley = (i: number) => {
    const pts: number[] = [i]
    let up = i
    for (let k = 0; k < 12; k++) {
      let best = -1
      const r = Math.floor(up / w), c = up % w
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const rr = r + a, cc = c + b, j = rr * w + cc
        if ((a || b) && rr >= 0 && rr < h && cc >= 0 && cc < w && down[j] === up && (best < 0 || acc[j] > acc[best])) best = j
      }
      if (best < 0) break
      up = best; pts.push(up)
    }
    let dn = i
    for (let k = 0; k < 12 && down[dn] >= 0; k++) { dn = down[dn]; pts.push(dn) }
    const rs = pts.map((p) => Math.floor(p / w)), cs = pts.map((p) => p % w)
    const ny = (Math.max(...rs) - Math.min(...rs)) * dy, ex = (Math.max(...cs) - Math.min(...cs)) * dx
    return ny > 1.7 * ex ? 'ns' : ex > 1.7 * ny ? 'ew' : null
  }
  const targets: Feature[] = picked.map((cd, k) => {
    const i = cd.i, [lng, lat] = ll([i % w, Math.floor(i / w)])
    const nf = near(lng, lat)
    const where = nf.length > 1 && nf[1].d < 600 ? `${nf[0].name} / ${nf[1].name}` : nf[0]?.name ?? ''
    const v = valley(i)
    const unit = unitAt([lng, lat])
    const en: string[] = [], af: string[] = []
    if (cd.junction) { en.push('Two drainage lines meet here, so water from both catchments gathers in one spot.'); af.push("Twee dreinerings­lyne kom hier bymekaar, so water van albei opvangsgebiede versamel op een plek.") }
    if (v) { en.push(`The valley runs ${v === 'ns' ? 'north–south' : 'east–west'} and fairly straight; a straight valley often follows a crack (fracture) in the rock.`); af.push(`Die vallei loop ${v === 'ns' ? 'noord–suid' : 'oos–wes'} en redelik reguit; 'n reguit vallei volg dikwels 'n kraak (breuk) in die rots.`) }
    en.push(`Catchment above this point about ${round10(ha(i))} ha.`); af.push(`Opvangsgebied bo hierdie punt ongeveer ${round10(ha(i))} ha.`)
    if (unit) { en.push(`On ${unit.name}${unit.lith ? ` (${unit.lith})` : ''}.`); af.push(`Op ${unit.name}${unit.lith ? ` (${unit.lith})` : ''}.`) }
    if (cd.dc < 900) { en.push(`About ${round50(cd.dc)} m from a boundary between two rock types; rock near a boundary is often more broken.`); af.push(`Ongeveer ${round50(cd.dc)} m van 'n grens tussen twee rotssoorte; rots naby 'n grens is dikwels meer gebreek.`) }
    if (rd[i] < 200) { en.push('Next to a ridge (harder rock such as a sandstone bed), which can carry water along its cracks.'); af.push("Langs 'n rif (harder rots soos 'n sandsteenlaag), wat water langs sy krake kan dra.") }
    if (slope[i] < 4) { en.push('Flat valley floor: easy to reach with a drilling rig.'); af.push("Plat valleibodem: maklik bereikbaar vir 'n boortoestel.") }
    en.push(`Height ${Math.round(g.z[i])} m.`); af.push(`Hoogte ${Math.round(g.z[i])} m.`)
    const kind = cd.junction ? ['Stream junction', 'Stroomaansluiting'] : v ? ['Straight valley', 'Reguit vallei'] : ['Valley', 'Vallei']
    return {
      type: 'Feature',
      properties: { rank: k + 1, title: `${kind[0]} at ${where}`, title_af: `${kind[1]} by ${where}`, why: en.join(' '), why_af: af.join(' ') },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    }
  })

  const fields: Feature[] = areas.map((a) => ({ type: 'Feature', properties: { no: shortNo(a.name), ha: a.hectares ?? null }, geometry: { type: 'Point', coordinates: centre(a.boundary) } }))

  const geology = rocks.length ? fc(rocks.map((u) => ({
    type: 'Feature', properties: { kind: 'unit', unit: u.name, lith: u.lith ?? null, descrip: u.descrip ?? null, colour: u.colour ?? null }, geometry: u.geometry,
  }))) : null

  return {
    contours: fc(contours), drainage: fc(drainage), wet: fc(wet), ridges: fc(ridges),
    heights: fc(heights), targets: fc(targets), fields: fc(fields), geology,
  }
}
