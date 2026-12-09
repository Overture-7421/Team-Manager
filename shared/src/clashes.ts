import { bookedInRow, peopleInSchedule, type Schedule, type ScheduleRow } from './scheduling'

/**
 * Cross-schedule clash detection: a person booked in two schedules of the same
 * event (typically pit and scouting) at overlapping matches or times.
 */
export interface ScheduleClash {
  personId: string
  /** Row in the schedule being checked. */
  rowId: string
  otherScheduleId: string
  otherRowId: string
}

export interface MatchRef {
  prefix: string
  n: number | null
}

/** Spellings of "qualification match". A bare number means the same: "14" is "Q14". */
const QUAL = new Set(['', 'q', 'qm', 'qual', 'quals', 'qualification', 'qualifier'])

export function parseMatch(raw: string): MatchRef {
  const s = raw.trim().toLowerCase()
  const m = s.match(/^(.*?)(\d+)$/)
  if (!m) return { prefix: s, n: null }
  const prefix = m[1].replace(/[\s.#]+$/, '')
  return { prefix: QUAL.has(prefix) ? 'q' : prefix, n: Number(m[2]) }
}

/**
 * One spelling per match, so "14", "q14" and "Qual 14" are all stored and shown
 * as "Q14". Anything that is not a qualification match is left as typed.
 */
export function normalizeMatch(raw: string): string {
  const s = raw.trim()
  const m = parseMatch(s)
  return m.prefix === 'q' && m.n !== null ? `Q${m.n}` : s
}

function matchEnds(r: ScheduleRow) {
  const from = r.matchFrom || r.label
  if (!from) return null
  return { from: parseMatch(from), to: parseMatch(r.matchTo || from) }
}

/** Do two match rows cover a common match? "Q3–Q8" overlaps "Q5"; "Q3" does not overlap "SF3". */
export function matchRowsOverlap(a: ScheduleRow, b: ScheduleRow): boolean {
  const x = matchEnds(a)
  const y = matchEnds(b)
  if (!x || !y) return false
  const numeric = (e: { from: MatchRef; to: MatchRef }) => e.from.n !== null && e.to.n !== null && e.from.prefix === e.to.prefix
  if (numeric(x) && numeric(y)) {
    if (x.from.prefix !== y.from.prefix) return false
    const x1 = Math.min(x.from.n!, x.to.n!)
    const x2 = Math.max(x.from.n!, x.to.n!)
    const y1 = Math.min(y.from.n!, y.to.n!)
    const y2 = Math.max(y.from.n!, y.to.n!)
    return x1 <= y2 && y1 <= x2
  }
  // Non-numeric names ("Finals"): only an exact shared endpoint counts.
  const key = (m: MatchRef) => `${m.prefix}#${m.n ?? ''}`
  const xs = new Set([key(x.from), key(x.to)])
  return [key(y.from), key(y.to)].some((k) => xs.has(k))
}

/** Half-open comparison: a block ending at 10:00 does not clash with one starting at 10:00. */
export function timeRowsOverlap(a: ScheduleRow, b: ScheduleRow): boolean {
  if (!a.start || !a.end || !b.start || !b.end) return false
  return Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end)
}

/**
 * Find people who are double-booked between `schedule` and the other schedules
 * of the same event. Only schedules with the same row mode can be compared
 * (a match has no clock time), so the rest come back as `uncomparable`.
 */
export function findClashes(schedule: Schedule, others: Schedule[]): { clashes: ScheduleClash[]; uncomparable: Schedule[] } {
  const clashes: ScheduleClash[] = []
  const uncomparable: Schedule[] = []
  for (const other of others) {
    // Schedules on different days of the event never overlap.
    if (other.id === schedule.id || other.eventId !== schedule.eventId || other.day !== schedule.day) continue
    if (other.mode !== schedule.mode) {
      if (peopleInSchedule(other).size > 0) uncomparable.push(other)
      continue
    }
    const overlap = schedule.mode === 'match' ? matchRowsOverlap : timeRowsOverlap
    for (const row of schedule.rows) {
      // Absent people are not double-booked; replacements covering for them are.
      const here = new Set(bookedInRow(row))
      if (here.size === 0) continue
      for (const otherRow of other.rows) {
        if (!overlap(row, otherRow)) continue
        for (const personId of new Set(bookedInRow(otherRow))) {
          if (here.has(personId)) clashes.push({ personId, rowId: row.id, otherScheduleId: other.id, otherRowId: otherRow.id })
        }
      }
    }
  }
  return { clashes, uncomparable }
}
