// Finds a field's edge on a stack of satellite pictures (10 m pixels).
// Start from the middle of the field, take in every touching pixel that looks like the field
// (same greenness and brightness on every picture date), then walk around the result to get the outline.
// Works on a plain grid (columns × rows); the caller turns grid corners into map positions.

export interface Stack {
  cols: number
  rows: number
  /** One value per pixel per layer (e.g. greenness and brightness for each date); NaN = no reading (cloud). */
  layers: Float32Array[]
}

export interface TraceResult {
  /** Outline in grid units: x = column, y = row, (0,0) = top-left corner of the grid. Closed (first = last). */
  ring: [number, number][]
  pixels: number
  /** 0–1: share of the edge where the land outside clearly looks different. */
  confidence: number
  /** 0–1: share of the edge where the search hit its limit (the old outline plus a margin, or another field). */
  limitShare: number
  mask: Uint8Array
}

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

/** How different each pixel looks from the seed pixels (about 1 = typical spread inside the field). */
export function difference(stack: Stack, seed: Uint8Array, minSpread: number[] = []): Float32Array {
  const n = stack.cols * stack.rows
  const centre: number[] = [], spread: number[] = []
  stack.layers.forEach((layer, k) => {
    const v: number[] = []
    for (let i = 0; i < n; i++) if (seed[i] && Number.isFinite(layer[i])) v.push(layer[i])
    if (!v.length) { centre.push(NaN); spread.push(NaN); return }
    const m = median(v)
    centre.push(m)
    spread.push(Math.max(1.4826 * median(v.map((x) => Math.abs(x - m))), minSpread[k] ?? 0.02))
  })
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let sum = 0, used = 0
    stack.layers.forEach((layer, k) => {
      const x = layer[i]
      if (!Number.isFinite(x) || !Number.isFinite(centre[k])) return
      const z = (x - centre[k]) / spread[k]
      sum += z * z
      used++
    })
    out[i] = used ? Math.sqrt(sum / used) : Infinity
  }
  return out
}

/** Grow from the seed through pixels with difference below `limit`, staying inside `allowed`. */
export function grow(cols: number, rows: number, diff: Float32Array, seed: Uint8Array, allowed: Uint8Array, limit: number): Uint8Array {
  const mask = new Uint8Array(cols * rows)
  const queue: number[] = []
  for (let i = 0; i < mask.length; i++) if (seed[i] && allowed[i] && diff[i] < limit) { mask[i] = 1; queue.push(i) }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], c = i % cols, r = (i - c) / cols
    const next = [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, r > 0 ? i - cols : -1, r < rows - 1 ? i + cols : -1]
    for (const j of next) if (j >= 0 && !mask[j] && allowed[j] && diff[j] < limit) { mask[j] = 1; queue.push(j) }
  }
  return mask
}

/** Keep only the biggest connected patch. */
export function largestPatch(cols: number, _rows: number, mask: Uint8Array): Uint8Array {
  const label = new Int32Array(mask.length)
  let best = 0, bestSize = 0, id = 0
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || label[s]) continue
    id++
    let size = 0
    const stack = [s]
    label[s] = id
    while (stack.length) {
      const i = stack.pop()!, c = i % cols
      size++
      for (const j of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, i - cols, i + cols]) {
        if (j >= 0 && j < mask.length && mask[j] && !label[j]) { label[j] = id; stack.push(j) }
      }
    }
    if (size > bestSize) { bestSize = size; best = id }
  }
  const out = new Uint8Array(mask.length)
  for (let i = 0; i < mask.length; i++) out[i] = label[i] === best && best ? 1 : 0
  return out
}

/** Fill holes (a dam or a bare patch inside the field stays part of the field). */
export function fillHoles(cols: number, rows: number, mask: Uint8Array): Uint8Array {
  const outside = new Uint8Array(mask.length)
  const stack: number[] = []
  const push = (i: number) => { if (!mask[i] && !outside[i]) { outside[i] = 1; stack.push(i) } }
  for (let c = 0; c < cols; c++) { push(c); push((rows - 1) * cols + c) }
  for (let r = 0; r < rows; r++) { push(r * cols); push(r * cols + cols - 1) }
  while (stack.length) {
    const i = stack.pop()!, c = i % cols
    if (c > 0) push(i - 1)
    if (c < cols - 1) push(i + 1)
    if (i >= cols) push(i - cols)
    if (i < mask.length - cols) push(i + cols)
  }
  const out = new Uint8Array(mask.length)
  for (let i = 0; i < mask.length; i++) out[i] = outside[i] ? 0 : 1
  return out
}

/** Smooth ragged pixels: in when 5+ of the 9 around it (itself included) are in, out when 3 or fewer, else unchanged (keeps square corners). */
export function majority(cols: number, rows: number, mask: Uint8Array): Uint8Array {
  const out = new Uint8Array(mask.length)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let n = 0
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc
      if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) n += mask[rr * cols + cc]
    }
    out[r * cols + c] = n >= 5 ? 1 : n <= 3 ? 0 : mask[r * cols + c]
  }
  return out
}

/** Shrink (negative) or widen (positive) a mask by whole pixels. */
export function grown(cols: number, rows: number, mask: Uint8Array, px: number): Uint8Array {
  let cur = mask
  for (let step = 0; step < Math.abs(px); step++) {
    const next = new Uint8Array(cur.length)
    for (let i = 0; i < cur.length; i++) {
      const c = i % cols, r = (i - c) / cols
      const around = [c > 0 ? cur[i - 1] : 0, c < cols - 1 ? cur[i + 1] : 0, r > 0 ? cur[i - cols] : 0, r < rows - 1 ? cur[i + cols] : 0]
      next[i] = px > 0 ? (cur[i] || around.some(Boolean) ? 1 : 0) : (cur[i] && around.every(Boolean) ? 1 : 0)
    }
    cur = next
  }
  return cur
}

/** Walk around the mask's pixel edges; returns the longest closed outline in grid units. */
export function outlineOf(cols: number, mask: Uint8Array): [number, number][] {
  const rows = mask.length / cols
  const at = (c: number, r: number) => (c >= 0 && c < cols && r >= 0 && r < rows ? mask[r * cols + c] : 0)
  const edges = new Map<string, [number, number][]>()
  const add = (x0: number, y0: number, x1: number, y1: number) => {
    const k = `${x0},${y0}`
    const list = edges.get(k)
    if (list) list.push([x1, y1]); else edges.set(k, [[x1, y1]])
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!at(c, r)) continue
    if (!at(c, r - 1)) add(c, r, c + 1, r)
    if (!at(c + 1, r)) add(c + 1, r, c + 1, r + 1)
    if (!at(c, r + 1)) add(c + 1, r + 1, c, r + 1)
    if (!at(c - 1, r)) add(c, r + 1, c, r)
  }
  let best: [number, number][] = []
  while (edges.size) {
    const [startKey] = edges.keys()
    const [sx, sy] = startKey.split(',').map(Number)
    const loop: [number, number][] = [[sx, sy]]
    let key = startKey
    for (;;) {
      const list = edges.get(key)
      if (!list?.length) break
      const [nx, ny] = list.pop()!
      if (!list.length) edges.delete(key)
      loop.push([nx, ny])
      key = `${nx},${ny}`
      if (nx === sx && ny === sy) break
    }
    if (loop.length > best.length) best = loop
  }
  return best
}

/** Douglas–Peucker on a closed ring: drop corners closer than `tol` to the straight line between their neighbours. */
export function simplifyRing(ring: [number, number][], tol: number): [number, number][] {
  const pts = ring.slice(0, -1)
  if (pts.length < 4) return ring
  // split at the two corners furthest apart so both halves are open lines
  let far = 0, farD = -1
  for (let i = 1; i < pts.length; i++) {
    const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2
    if (d > farD) { farD = d; far = i }
  }
  const line = (p: [number, number][]): [number, number][] => {
    if (p.length < 3) return p
    const [a, b] = [p[0], p[p.length - 1]]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    let idx = 0, max = -1
    for (let i = 1; i < p.length - 1; i++) {
      const d = Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / len
      if (d > max) { max = d; idx = i }
    }
    if (max <= tol) return [a, b]
    return [...line(p.slice(0, idx + 1)).slice(0, -1), ...line(p.slice(idx))]
  }
  const first = line(pts.slice(0, far + 1))
  const second = line([...pts.slice(far), pts[0]])
  const out = [...first.slice(0, -1), ...second.slice(0, -1)]
  return out.length >= 3 ? [...out, out[0]] : ring
}

/** Twice the signed area of a ring (grid units). */
export function ringArea2(ring: [number, number][]): number {
  let s = 0
  for (let i = 0; i < ring.length - 1; i++) s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
  return s
}

export interface TraceOptions {
  /** How different a pixel may look and still count as the field (default 2.5). */
  limit?: number
  /** Smallest spread per layer, so a very even field does not stop at every small change. */
  minSpread?: number[]
  /** Corner tolerance for the outline, in pixels (default 0.7). */
  simplify?: number
  /** The outline as drawn before. Where no edge is seen (the search runs into its limit), the old line is kept. */
  old?: Uint8Array
}

/** Trace one field. `seed` = pixels surely inside it; `allowed` = where its edge may be. */
export function traceField(stack: Stack, seed: Uint8Array, allowed: Uint8Array, opts: TraceOptions = {}): TraceResult | null {
  const { cols, rows } = stack
  const limit = opts.limit ?? 2.5
  const diff = difference(stack, seed, opts.minSpread)
  let mask = grow(cols, rows, diff, seed, allowed, limit)
  mask = largestPatch(cols, rows, mask)
  mask = fillHoles(cols, rows, mask)
  mask = largestPatch(cols, rows, majority(cols, rows, mask))

  // Leaks: parts outside the old outline that reach the outer limit, i.e. no edge was seen there.
  const leak = new Uint8Array(mask.length)
  if (opts.old) {
    const old = opts.old
    const atLimit = (i: number) => {
      const c = i % cols, r = (i - c) / cols
      return c === 0 || r === 0 || c === cols - 1 || r === rows - 1 || !allowed[i - 1] || !allowed[i + 1] || !allowed[i - cols] || !allowed[i + cols]
    }
    const stack: number[] = []
    for (let i = 0; i < mask.length; i++) if (mask[i] && !old[i] && atLimit(i)) { leak[i] = 1; stack.push(i) }
    while (stack.length) {
      const i = stack.pop()!, c = i % cols
      for (const j of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, i - cols, i + cols]) {
        if (j >= 0 && j < mask.length && mask[j] && !old[j] && !leak[j]) { leak[j] = 1; stack.push(j) }
      }
    }
    for (let i = 0; i < mask.length; i++) if (leak[i]) mask[i] = 0
    mask = largestPatch(cols, rows, fillHoles(cols, rows, mask))
  }
  let pixels = 0
  for (const v of mask) pixels += v
  if (pixels < 4) return null

  // How sure: look just outside every edge of the shape.
  let edgesN = 0, clear = 0, limited = 0
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    const c = i % cols, r = (i - c) / cols
    for (const [cc, rr] of [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]]) {
      if (cc < 0 || cc >= cols || rr < 0 || rr >= rows) { edgesN++; limited++; continue }
      const j = rr * cols + cc
      if (mask[j]) continue
      edgesN++
      if (leak[j]) { limited++; continue }
      if (!allowed[j]) { if (diff[j] < limit) limited++; else clear++; continue }
      if (diff[j] >= limit * 1.4) clear++
    }
  }
  const ring = simplifyRing(outlineOf(cols, mask), opts.simplify ?? 0.7)
  return { ring, pixels, mask, confidence: edgesN ? clear / edgesN : 0, limitShare: edgesN ? limited / edgesN : 0 }
}

export type Sureness = 'high' | 'medium' | 'low'
export function sureness(r: Pick<TraceResult, 'confidence' | 'limitShare'>): Sureness {
  if (r.confidence >= 0.7 && r.limitShare < 0.15) return 'high'
  if (r.confidence >= 0.45 && r.limitShare < 0.35) return 'medium'
  return 'low'
}
