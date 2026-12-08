// Water on the farm: points (boreholes, windpumps, dams, JoJo tanks, taps, valves...), pipes, checks of levels,
// and the height check that says whether water will run downhill along a pipe by itself.
import { useQuery } from '@tanstack/react-query'
import type { LineString } from 'geojson'
import { useFarmId } from '../farm/FarmProvider'
import { supabase, type Tables } from './supabase'

export type WaterPoint = Tables<'water_points'>
export type WaterPipe = Tables<'water_pipes'>
export type WaterCheck = Tables<'water_checks'>

export const POINT_KINDS = ['borehole', 'windpump', 'spring', 'dam', 'tank', 'reservoir', 'trough', 'tap', 'valve', 'pump', 'other'] as const
export type PointKind = (typeof POINT_KINDS)[number]
export const POINT_EMOJI: Record<PointKind, string> = {
  borehole: '🕳️', windpump: '🌬️', spring: '💧', dam: '🌊', tank: '🛢️', reservoir: '🏛️', trough: '🐄', tap: '🚰', valve: '🔀', pump: '⚙️', other: '📍',
}
/** Kinds that hold water: these get a size and level checks (and later a sensor). */
export const STORAGE: PointKind[] = ['dam', 'tank', 'reservoir', 'trough']
/** Kinds where water comes from. */
export const SOURCES: PointKind[] = ['borehole', 'windpump', 'spring', 'pump']
/** Fittings on the pipes: these get a "how it works" note. */
export const FITTINGS: PointKind[] = ['tap', 'valve']

export const PIPE_KINDS = ['main', 'branch', 'irrigation', 'overflow', 'other'] as const
export const PIPE_COLOUR: Record<string, string> = { main: '#1565c0', branch: '#29b6f6', irrigation: '#00bfa5', overflow: '#90a4ae', other: '#7e57c2' }
export const SENSOR_KINDS = ['float', 'pressure', 'ultrasonic', 'flow', 'other'] as const

async function rows<T>(p: PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const { data, error } = await p
  if (error) throw new Error(error.message)
  return data ?? []
}

export function useWaterPoints() {
  const farmId = useFarmId()
  return useQuery({ queryKey: ['water_points', farmId], queryFn: () => rows(supabase.from('water_points').select('*').eq('farm_id', farmId).is('deleted_at', null).order('name')) })
}
export function useWaterPipes() {
  const farmId = useFarmId()
  return useQuery({ queryKey: ['water_pipes', farmId], queryFn: () => rows(supabase.from('water_pipes').select('*').eq('farm_id', farmId).is('deleted_at', null).order('name')) })
}
/** Newest check per water point. */
export function useLatestChecks() {
  const farmId = useFarmId()
  return useQuery({
    queryKey: ['water_checks', farmId],
    queryFn: async () => {
      const all = await rows(supabase.from('water_checks').select('*').eq('farm_id', farmId).is('deleted_at', null).order('date', { ascending: false }).order('created_at', { ascending: false }).limit(500))
      const m = new Map<string, WaterCheck>()
      for (const c of all) if (!m.has(c.water_point_id)) m.set(c.water_point_id, c)
      return { latest: m, all }
    },
  })
}

// ---------- distances and heights

const R = 6371008.8
export function metresBetween([lng1, lat1]: number[], [lng2, lat2]: number[]) {
  const toR = Math.PI / 180
  const a = Math.sin(((lat2 - lat1) * toR) / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(((lng2 - lng1) * toR) / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}
export const lineLength = (l: LineString) => l.coordinates.slice(1).reduce((s, p, i) => s + metresBetween(l.coordinates[i], p), 0)

/** Points every `step` metres along a line (ends included), with their distance from the start. */
export function samplesAlong(l: LineString, step = 15): { d: number; lng: number; lat: number }[] {
  const out: { d: number; lng: number; lat: number }[] = []
  let done = 0
  const c = l.coordinates
  out.push({ d: 0, lng: c[0][0], lat: c[0][1] })
  for (let i = 1; i < c.length; i++) {
    const seg = metresBetween(c[i - 1], c[i])
    const n = Math.max(1, Math.ceil(seg / step))
    for (let k = 1; k <= n; k++) {
      const t = k / n
      out.push({ d: done + seg * t, lng: c[i - 1][0] + (c[i][0] - c[i - 1][0]) * t, lat: c[i - 1][1] + (c[i][1] - c[i - 1][1]) * t })
    }
    done += seg
  }
  return out
}

export type FlowVerdict = 'gravity' | 'hump' | 'pump'
export interface FlowCheck {
  start: number // water level at the start (ground + stand), m
  end: number // outlet height at the end, m
  high: number // highest ground between the ends
  highAt: number // its distance from the start, m
  drop: number // start minus end (positive = downhill)
  bar: number // pressure at the end with the water standing still, before pipe losses
  verdict: FlowVerdict
  length: number
}

/**
 * Will water run from the start to the end by itself?
 * startExtra: how high the water stands above the ground at the start (tank stand, water depth in a dam).
 * endExtra: how high the outlet is above the ground at the end (a tank inlet on a stand).
 * 10 m of fall gives about 1 bar (0.98) with no water flowing; long, thin pipes lose some of that when water runs.
 */
export function checkFlow(profile: { d: number; z: number }[], startExtra = 0, endExtra = 0): FlowCheck {
  const first = profile[0], last = profile[profile.length - 1]
  const start = first.z + startExtra, end = last.z + endExtra
  let high = -Infinity, highAt = 0
  for (const p of profile.slice(1, -1)) if (p.z > high) { high = p.z; highAt = p.d }
  if (!Number.isFinite(high)) { high = Math.max(first.z, last.z); highAt = 0 }
  const drop = start - end
  const verdict: FlowVerdict = drop <= 0.5 ? 'pump' : high > start - 1 ? 'hump' : 'gravity'
  return { start, end, high, highAt, drop, bar: Math.round(Math.max(0, drop) * 0.0981 * 10) / 10, verdict, length: last.d }
}

/** Height at a point from a height grid (smooth in-between value of the four nearest cells). */
export function heightAt(g: { w: number; h: number; west: number; north: number; dLng: number; dLat: number; z: Float32Array }, lng: number, lat: number) {
  const x = (lng - g.west) / g.dLng - 0.5, y = (g.north - lat) / g.dLat - 0.5
  const c0 = Math.max(0, Math.min(g.w - 2, Math.floor(x))), r0 = Math.max(0, Math.min(g.h - 2, Math.floor(y)))
  const tx = Math.max(0, Math.min(1, x - c0)), ty = Math.max(0, Math.min(1, y - r0))
  const z = (r: number, c: number) => g.z[r * g.w + c]
  return (z(r0, c0) * (1 - tx) + z(r0, c0 + 1) * tx) * (1 - ty) + (z(r0 + 1, c0) * (1 - tx) + z(r0 + 1, c0 + 1) * tx) * ty
}

/** Ground heights along a line from the free satellite heights (through the app's server). */
export async function heightProfile(l: LineString): Promise<{ d: number; z: number; lng: number; lat: number }[]> {
  const { loadHeights } = await import('./terrain/makeLayers')
  const lngs = l.coordinates.map((p) => p[0]), lats = l.coordinates.map((p) => p[1])
  const m = 0.003
  const g = await loadHeights({ west: Math.min(...lngs) - m, east: Math.max(...lngs) + m, south: Math.min(...lats) - m, north: Math.max(...lats) + m })
  return samplesAlong(l).map((s) => ({ ...s, z: Math.round(heightAt(g, s.lng, s.lat) * 10) / 10 }))
}

/** Phone GPS position with its height, if the phone gives one. Phone heights are often 5–15 m out. */
export function phoneHeight(): Promise<{ lat: number; lng: number; alt: number | null; altAcc: number | null; acc: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('no-gps')); return }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, alt: p.coords.altitude, altAcc: p.coords.altitudeAccuracy, acc: p.coords.accuracy }),
      (e) => reject(new Error(e.message || 'no-gps')),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    )
  })
}

/** Litres in a store from its size and level. */
export const litresAt = (capacity: number | null, pct: number | null) => (capacity != null && pct != null ? Math.round((capacity * pct) / 100) : null)
