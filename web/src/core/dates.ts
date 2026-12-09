/** Small date helpers; no external library needed for this module. */

/** "2026-11-06T18:30" (datetime-local value) -> ISO string. */
export function fromLocalInput(v: string) {
  return new Date(v).toISOString()
}

/** ISO -> value usable by <input type="datetime-local">. */
export function toLocalInput(iso: string) {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function dayKey(iso: string) {
  const d = new Date(iso)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

export function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
}

/** "YYYY-MM-DD" -> "Mar 14, 2027" without timezone shifting. */
export function formatDate(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatDateRange(start: string, end: string) {
  return start === end ? formatDate(start) : `${formatDate(start)} – ${formatDate(end)}`
}

export function formatTimeRange(startIso: string, endIso: string) {
  const opts: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }
  return `${new Date(startIso).toLocaleTimeString(undefined, opts)} – ${new Date(endIso).toLocaleTimeString(undefined, opts)}`
}

/** Default shift window on a given day (YYYY-MM-DD): 8:00–10:00 local. */
export function defaultShiftWindow(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number)
  const s = new Date(y, m - 1, d, 8, 0)
  const e = new Date(y, m - 1, d, 10, 0)
  return { start: s.toISOString(), end: e.toISOString() }
}

export function todayYmd() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Every day of an inclusive YYYY-MM-DD range. */
export function daysBetween(startYmd: string, endYmd: string): string[] {
  const out: string[] = []
  const [y, m, d] = startYmd.split('-').map(Number)
  const cur = new Date(y, m - 1, d)
  const pad = (n: number) => String(n).padStart(2, '0')
  for (let i = 0; i < 60; i++) {
    const ymd = `${cur.getFullYear()}-${pad(cur.getMonth() + 1)}-${pad(cur.getDate())}`
    out.push(ymd)
    if (ymd >= endYmd) break
    cur.setDate(cur.getDate() + 1)
  }
  return out
}

/** ISO -> local "YYYY-MM-DD". */
export function toYmd(iso: string) {
  return toLocalInput(iso).slice(0, 10)
}

/** ISO -> local "HH:MM". */
export function toHHMM(iso: string) {
  return toLocalInput(iso).slice(11, 16)
}

/** "YYYY-MM-DD" + "HH:MM" (local) -> ISO. */
export function combineLocal(ymd: string, hhmm: string) {
  return fromLocalInput(`${ymd}T${hhmm}`)
}

export function formatShortDay(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}
