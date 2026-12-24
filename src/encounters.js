import { useEffect, useState } from 'react'

// Random arrivals for the Yeti chase and dropped-gear pick-ups. Each kind shows up a random
// 5–10 times a day, at random times that differ every day and on every device. Only one can be
// waiting at a time: an arrival you miss is replaced by the next one, so they can't be saved up
// and done back to back. A gear pick-up also leaves after an hour, so it is never just always there
// (one pick-up gives one try at every dropped item). Kept on this device only.
const KEY = 'everest.arrivals'
const MIN = 5, MAX = 10
const STAYS = { gear: 60 } // minutes an arrival waits before it leaves (none = until the next one)
const today = () => new Date().toLocaleDateString('en-CA')

function salt() {
  let s = localStorage.getItem(KEY + '.salt') || spareSalt
  if (!s) { s = Math.random().toString(36).slice(2, 10); spareSalt = s; try { localStorage.setItem(KEY + '.salt', s) } catch {} }
  return s
}
let spareSalt = '' // used when this device's storage is full
// Small seeded random numbers (mulberry32) so a day's schedule is the same on every reload.
function rng(seed) {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19) }
  let a = h >>> 0
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
// Today's arrival times for a kind, in minutes after local midnight, sorted.
export function schedule(kind, day = today()) {
  const r = rng(`${kind}|${day}|${salt()}`)
  const n = MIN + Math.floor(r() * (MAX - MIN + 1))
  return Array.from({ length: n }, () => Math.floor(r() * 1440)).sort((a, b) => a - b)
}
const dayBefore = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d - 1).toLocaleDateString('en-CA') }
// Saved: { day, used: { kind: [index] }, prev?: { day, used } }. `prev` is yesterday's used list, kept
// across midnight so a gear pick-up that arrived late can still be waiting (and spent) after 00:00.
const read = () => {
  const fresh = { day: today(), used: {} }
  try {
    const v = JSON.parse(localStorage.getItem(KEY))
    if (!v || !v.used) return fresh
    if (v.day === today()) return v
    return v.day === dayBefore(today()) ? { ...fresh, prev: { day: v.day, used: v.used } } : fresh
  } catch { return fresh }
}
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }

// The arrival waiting right now: { i, prev } (index in today's schedule, or in yesterday's when prev),
// or null. A kind with a STAYS limit carries yesterday's last arrival past midnight while it is still
// inside its stay (a 23:30 pick-up is still there at 00:15); others never carry over.
function find(kind) {
  const times = schedule(kind), m = nowMin(), v = read()
  let last = -1
  times.forEach((t, i) => { if (t <= m) last = i })
  if (last >= 0) {
    if (STAYS[kind] && m - times[last] > STAYS[kind]) return null
    return (v.used[kind] || []).includes(last) ? null : { i: last, prev: false }
  }
  if (!STAYS[kind]) return null
  const yd = dayBefore(today()), ytimes = schedule(kind, yd), pl = ytimes.length - 1
  if (pl < 0 || m + 1440 - ytimes[pl] > STAYS[kind]) return null
  return v.prev && v.prev.day === yd && (v.prev.used[kind] || []).includes(pl) ? null : { i: pl, prev: true }
}
// The arrival waiting right now (its index in that day's schedule), or -1.
export const waiting = kind => find(kind)?.i ?? -1
export function spendArrival(kind) {
  const w = find(kind)
  if (!w) return
  const v = read()
  if (w.prev && !v.prev) v.prev = { day: dayBefore(today()), used: {} }
  const used = w.prev ? v.prev.used : v.used
  used[kind] = [...(used[kind] || []), w.i]
  try { localStorage.setItem(KEY, JSON.stringify(v)) } catch {}
  window.dispatchEvent(new Event('everest-arrivals'))
}

// Re-check every minute (and when the game comes back on screen) so arrivals appear live.
export function useArrival(kind) {
  const [on, setOn] = useState(() => waiting(kind) >= 0)
  useEffect(() => {
    const check = () => setOn(waiting(kind) >= 0)
    const t = setInterval(check, 60000)
    document.addEventListener('visibilitychange', check); window.addEventListener('everest-arrivals', check)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); window.removeEventListener('everest-arrivals', check) }
  }, [kind])
  return on
}
