// Grid maths for the farm terrain study: works on a height grid (row 0 = north), no map library needed.

export interface Grid {
  w: number
  h: number
  west: number // longitude of the left edge
  north: number // latitude of the top edge
  dLng: number // cell size in degrees
  dLat: number
  z: Float32Array // height in metres, row by row from the north
}

export type Pt = [number, number] // [x, y] in grid units: x = column, y = row (cell centres at whole numbers)

/** Metres per cell across (dx) and down (dy) at the grid's middle latitude. */
export function cellMetres(g: Grid) {
  const lat = g.north - (g.h / 2) * g.dLat
  return { dx: g.dLng * 111320 * Math.cos((lat * Math.PI) / 180), dy: g.dLat * 110950 }
}
export const toLngLat = (g: Grid, [x, y]: Pt): [number, number] =>
  [Math.round((g.west + (x + 0.5) * g.dLng) * 1e5) / 1e5, Math.round((g.north - (y + 0.5) * g.dLat) * 1e5) / 1e5]
export const toGrid = (g: Grid, lng: number, lat: number): Pt => [(lng - g.west) / g.dLng - 0.5, (g.north - lat) / g.dLat - 0.5]

/** Gaussian blur (sigma in cells), to take the noise out of satellite heights before drawing lines. */
export function smooth(z: Float32Array, w: number, h: number, sigma = 1): Float32Array {
  const rad = Math.ceil(sigma * 3)
  const k = Array.from({ length: rad * 2 + 1 }, (_, i) => Math.exp(-((i - rad) ** 2) / (2 * sigma * sigma)))
  const pass = (src: Float32Array, horiz: boolean) => {
    const out = new Float32Array(src.length)
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
      let s = 0, n = 0
      for (let i = -rad; i <= rad; i++) {
        const rr = horiz ? r : r + i, cc = horiz ? c + i : c
        if (rr < 0 || rr >= h || cc < 0 || cc >= w) continue
        s += src[rr * w + cc] * k[i + rad]; n += k[i + rad]
      }
      out[r * w + c] = s / n
    }
    return out
  }
  return pass(pass(z, true), false)
}

/** Max (or min) over a size × size square around each cell. */
export function squareFilter(z: ArrayLike<number>, w: number, h: number, size: number, op: 'max' | 'min'): Float32Array {
  const rad = Math.floor(size / 2)
  const f = op === 'max' ? Math.max : Math.min
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h)
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    let v = z[r * w + c]
    for (let i = Math.max(0, c - rad); i <= Math.min(w - 1, c + rad); i++) v = f(v, z[r * w + i])
    tmp[r * w + c] = v
  }
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    let v = tmp[r * w + c]
    for (let i = Math.max(0, r - rad); i <= Math.min(h - 1, r + rad); i++) v = f(v, tmp[i * w + c])
    out[r * w + c] = v
  }
  return out
}

/** Mean over a size × size square (edges use the cells that exist). */
export function meanFilter(z: Float32Array, w: number, h: number, size: number): Float32Array {
  const I = new Float64Array((w + 1) * (h + 1))
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) I[(r + 1) * (w + 1) + c + 1] = z[r * w + c] + I[r * (w + 1) + c + 1] + I[(r + 1) * (w + 1) + c] - I[r * (w + 1) + c]
  const rad = Math.floor(size / 2), out = new Float32Array(w * h)
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const r0 = Math.max(0, r - rad), r1 = Math.min(h, r + rad + 1), c0 = Math.max(0, c - rad), c1 = Math.min(w, c + rad + 1)
    const s = I[r1 * (w + 1) + c1] - I[r0 * (w + 1) + c1] - I[r1 * (w + 1) + c0] + I[r0 * (w + 1) + c0]
    out[r * w + c] = s / ((r1 - r0) * (c1 - c0))
  }
  return out
}

// ---------- water flow

class Heap { // smallest value first
  private v: number[] = []; private k: number[] = []
  get size() { return this.k.length }
  push(key: number, val: number) {
    this.k.push(key); this.v.push(val)
    let i = this.k.length - 1
    while (i > 0) { const p = (i - 1) >> 1; if (this.v[p] <= this.v[i]) break; this.swap(i, p); i = p }
  }
  pop(): number {
    const top = this.k[0], lastK = this.k.pop()!, lastV = this.v.pop()!
    if (this.k.length) {
      this.k[0] = lastK; this.v[0] = lastV
      let i = 0
      for (;;) {
        const l = 2 * i + 1, r = l + 1
        let m = i
        if (l < this.k.length && this.v[l] < this.v[m]) m = l
        if (r < this.k.length && this.v[r] < this.v[m]) m = r
        if (m === i) break
        this.swap(i, m); i = m
      }
    }
    return top
  }
  private swap(a: number, b: number) { [this.k[a], this.k[b]] = [this.k[b], this.k[a]]; [this.v[a], this.v[b]] = [this.v[b], this.v[a]] }
}

const NB = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] as const

export interface Flow {
  down: Int32Array // index of the cell water flows to, -1 at the edge
  acc: Float32Array // number of cells draining through each cell (itself included)
}

/** Fills hollows (so water can always run off the edge) and works out where water flows and how much gathers. */
export function flow(z: Float32Array, w: number, h: number, dx: number, dy: number): Flow {
  const filled = Float32Array.from(z)
  const seen = new Uint8Array(w * h)
  const heap = new Heap()
  const order: number[] = []
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (r === 0 || c === 0 || r === h - 1 || c === w - 1) { heap.push(r * w + c, z[r * w + c]); seen[r * w + c] = 1 }
  while (heap.size) {
    const i = heap.pop(); order.push(i)
    const r = Math.floor(i / w), c = i % w
    for (const [a, b] of NB) {
      const rr = r + a, cc = c + b
      if (rr < 0 || rr >= h || cc < 0 || cc >= w) continue
      const j = rr * w + cc
      if (seen[j]) continue
      seen[j] = 1
      filled[j] = Math.max(z[j], filled[i] + 1e-3)
      heap.push(j, filled[j])
    }
  }
  const down = new Int32Array(w * h).fill(-1)
  for (let r = 1; r < h - 1; r++) for (let c = 1; c < w - 1; c++) {
    let best = 0, bi = -1
    for (const [a, b] of NB) {
      const j = (r + a) * w + c + b
      const s = (filled[r * w + c] - filled[j]) / Math.hypot(a * dy, b * dx)
      if (s > best) { best = s; bi = j }
    }
    down[r * w + c] = bi
  }
  const acc = new Float32Array(w * h).fill(1)
  for (let k = order.length - 1; k >= 0; k--) { const i = order[k]; if (down[i] >= 0) acc[down[i]] += acc[i] }
  return { down, acc }
}

// ---------- lines and shapes

/**
 * Lines where the grid crosses `level` (marching squares), joined into continuous lines.
 * Closed loops end on their first point.
 */
export function isolines(v: ArrayLike<number>, w: number, h: number, level: number): Pt[][] {
  const above = (r: number, c: number) => v[r * w + c] >= level
  const cross = (r0: number, c0: number, r1: number, c1: number): Pt => {
    const a = v[r0 * w + c0], b = v[r1 * w + c1]
    const t = a === b ? 0.5 : (level - a) / (b - a)
    return [c0 + (c1 - c0) * t, r0 + (r1 - r0) * t]
  }
  // edge ids: top of cell (r,c) = horizontal edge at row r, left = vertical edge at column c
  const H = (r: number, c: number) => (r * w + c) * 2, V = (r: number, c: number) => (r * w + c) * 2 + 1
  const segs: [number, number][] = []
  const pos = new Map<number, Pt>()
  const edge = (id: number, p: () => Pt) => { if (!pos.has(id)) pos.set(id, p()); return id }
  for (let r = 0; r < h - 1; r++) for (let c = 0; c < w - 1; c++) {
    const tl = above(r, c), tr = above(r, c + 1), br = above(r + 1, c + 1), bl = above(r + 1, c)
    const idx = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0)
    if (idx === 0 || idx === 15) continue
    const T = () => edge(H(r, c), () => cross(r, c, r, c + 1))
    const B = () => edge(H(r + 1, c), () => cross(r + 1, c, r + 1, c + 1))
    const Lf = () => edge(V(r, c), () => cross(r, c, r + 1, c))
    const R = () => edge(V(r, c + 1), () => cross(r, c + 1, r + 1, c + 1))
    const centre = (v[r * w + c] + v[r * w + c + 1] + v[(r + 1) * w + c] + v[(r + 1) * w + c + 1]) / 4 >= level
    switch (idx) {
      case 1: case 14: segs.push([Lf(), B()]); break
      case 2: case 13: segs.push([B(), R()]); break
      case 3: case 12: segs.push([Lf(), R()]); break
      case 4: case 11: segs.push([T(), R()]); break
      case 6: case 9: segs.push([T(), B()]); break
      case 7: case 8: segs.push([Lf(), T()]); break
      case 5: if (centre) { segs.push([Lf(), T()]); segs.push([B(), R()]) } else { segs.push([Lf(), B()]); segs.push([T(), R()]) } break
      case 10: if (centre) { segs.push([T(), R()]); segs.push([Lf(), B()]) } else { segs.push([Lf(), T()]); segs.push([B(), R()]) } break
    }
  }
  const byEnd = new Map<number, number[]>()
  segs.forEach(([a, b], i) => { for (const e of [a, b]) { const l = byEnd.get(e); if (l) l.push(i); else byEnd.set(e, [i]) } })
  const used = new Uint8Array(segs.length)
  const lines: Pt[][] = []
  const walk = (start: number, from: number) => {
    const ids: number[] = [from]
    let cur = start, at = from
    for (;;) {
      used[cur] = 1
      const [a, b] = segs[cur]
      at = a === at ? b : a
      ids.push(at)
      const next = (byEnd.get(at) ?? []).find((s) => !used[s])
      if (next === undefined) break
      cur = next
    }
    return ids
  }
  // open lines first (start at an end used by one segment), then loops
  for (const [e, l] of byEnd) if (l.length === 1 && !used[l[0]]) lines.push(walk(l[0], e).map((id) => pos.get(id)!))
  for (let i = 0; i < segs.length; i++) if (!used[i]) lines.push(walk(i, segs[i][0]).map((id) => pos.get(id)!))
  return lines
}

/** Douglas-Peucker: drops points closer than tol (grid units) to the line. */
export function simplify(p: Pt[], tol: number): Pt[] {
  if (p.length < 3) return p
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1
  const stack: [number, number][] = [[0, p.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()!
    let best = -1, bi = -1
    const [x1, y1] = p[a], [x2, y2] = p[b], L = Math.hypot(x2 - x1, y2 - y1)
    for (let i = a + 1; i < b; i++) {
      const d = L === 0 ? Math.hypot(p[i][0] - x1, p[i][1] - y1) : Math.abs((x2 - x1) * (y1 - p[i][1]) - (x1 - p[i][0]) * (y2 - y1)) / L
      if (d > best) { best = d; bi = i }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]) }
  }
  return p.filter((_, i) => keep[i])
}

/** Groups of touching cells (8 neighbours) that are set in the mask. */
export function regions(mask: Uint8Array, w: number, h: number): number[][] {
  const lab = new Int32Array(w * h).fill(-1)
  const out: number[][] = []
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || lab[s] >= 0) continue
    const cells: number[] = [s]; lab[s] = out.length
    for (let k = 0; k < cells.length; k++) {
      const r = Math.floor(cells[k] / w), c = cells[k] % w
      for (const [a, b] of NB) {
        const rr = r + a, cc = c + b, j = rr * w + cc
        if (rr >= 0 && rr < h && cc >= 0 && cc < w && mask[j] && lab[j] < 0) { lab[j] = out.length; cells.push(j) }
      }
    }
    out.push(cells)
  }
  return out
}

/** Outline (longest closed ring, grid units) of one group of cells. */
export function outline(cells: number[], w: number): Pt[] {
  let r0 = Infinity, r1 = -Infinity, c0 = Infinity, c1 = -Infinity
  for (const i of cells) { const r = Math.floor(i / w), c = i % w; r0 = Math.min(r0, r); r1 = Math.max(r1, r); c0 = Math.min(c0, c); c1 = Math.max(c1, c) }
  const W = c1 - c0 + 3, H = r1 - r0 + 3
  const m = new Float32Array(W * H)
  for (const i of cells) m[(Math.floor(i / w) - r0 + 1) * W + (i % w) - c0 + 1] = 1
  const ring = isolines(m, W, H, 0.5).sort((a, b) => b.length - a.length)[0] ?? []
  return ring.map(([x, y]) => [x + c0 - 1, y + r0 - 1])
}

export function binary(mask: Uint8Array, w: number, h: number, op: 'grow' | 'shrink', size: number): Uint8Array {
  const f = squareFilter(mask, w, h, size, op === 'grow' ? 'max' : 'min')
  return Uint8Array.from(f, (v) => (v > 0.5 ? 1 : 0))
}

/** Fills holes in a mask: cells not reachable from the border through unset cells. */
export function fillHoles(mask: Uint8Array, w: number, h: number): Uint8Array {
  const outside = new Uint8Array(w * h), q: number[] = []
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if ((r === 0 || c === 0 || r === h - 1 || c === w - 1) && !mask[r * w + c]) { outside[r * w + c] = 1; q.push(r * w + c) }
  for (let k = 0; k < q.length; k++) {
    const r = Math.floor(q[k] / w), c = q[k] % w
    for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const rr = r + a, cc = c + b, j = rr * w + cc
      if (rr >= 0 && rr < h && cc >= 0 && cc < w && !mask[j] && !outside[j]) { outside[j] = 1; q.push(j) }
    }
  }
  return Uint8Array.from(outside, (o) => (o ? 0 : 1))
}

/** Sets every cell whose centre lies inside the ring (lng/lat) in the mask. */
export function paintRing(g: Grid, mask: Uint8Array, ring: number[][]) {
  const pts = ring.map(([lng, lat]) => toGrid(g, lng, lat))
  const ys = pts.map((p) => p[1])
  const r0 = Math.max(0, Math.floor(Math.min(...ys))), r1 = Math.min(g.h - 1, Math.ceil(Math.max(...ys)))
  for (let r = r0; r <= r1; r++) {
    const xs: number[] = []
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j]
      if ((yi > r) !== (yj > r)) xs.push(xi + ((r - yi) / (yj - yi)) * (xj - xi))
    }
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2) for (let c = Math.max(0, Math.ceil(xs[k])); c <= Math.min(g.w - 1, Math.floor(xs[k + 1])); c++) mask[r * g.w + c] = 1
  }
}
