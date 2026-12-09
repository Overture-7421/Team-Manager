import { normalizeMatch, parseMatch } from './clashes'
import type { Schedule, ScheduleRow } from './scheduling'

/**
 * Day-of tracking: which shift is on now and which is up next.
 *
 * Nobody presses "next" on every schedule. One input drives each kind:
 *
 *   match schedules   follow the event's current match (set once, on the Live board)
 *   time schedules    follow the clock
 *
 * A schedule only runs on its own day (see `today` in LiveContext).
 *
 * A mentor or coach can still pick a shift by hand on one schedule
 * (`schedule.live`). That pick holds until the automatic source moves on:
 *   - match schedules: until the event's current match is set again (the server clears it)
 *   - time schedules:  until the next shift is due to start
 */

/** The event-wide "current match", shared by every match schedule of the event. */
export interface EventLive {
  /** The event's id (one record per event). */
  id: string
  /** e.g. "Q14". */
  currentMatch: string
  setBy: string
  setAt: string
}

export type LiveSource = 'manual' | 'match' | 'clock'
export type ShiftState = 'done' | 'now' | 'next' | 'later'

export interface LiveContext {
  /** The event's current match, if one is set. */
  match?: string
  now?: Date
  /** Today (YYYY-MM-DD). When given, only a schedule whose day is today can be running. */
  today?: string
}

export interface LiveRows {
  current?: ScheduleRow
  next?: ScheduleRow
  /** What decided `current`/`next`. Undefined when nothing is tracking this schedule yet. */
  source?: LiveSource
  /** Where each row stands, for dimming finished shifts. */
  stateOf: (rowId: string) => ShiftState
}

/** Does this match row cover the given match? "Q5–Q8" covers "Q6"; "Q5" does not cover "SF5". */
export function rowCoversMatch(row: ScheduleRow, match: string): boolean {
  const from = row.matchFrom || row.label
  if (!from) return false
  const m = parseMatch(match)
  const a = parseMatch(from)
  const b = parseMatch(row.matchTo || from)
  if (m.n !== null && a.n !== null && b.n !== null && a.prefix === b.prefix) {
    return m.prefix === a.prefix && Math.min(a.n, b.n) <= m.n && m.n <= Math.max(a.n, b.n)
  }
  const same = (x: typeof m) => x.prefix === m.prefix && x.n === m.n
  return same(a) || same(b)
}

/** "Q14" -> "Q15". Undefined when the match has no number to count up from. */
export function nextMatch(match: string): string | undefined {
  const m = normalizeMatch(match).match(/^(.*?)(\d+)$/)
  return m ? `${m[1]}${Number(m[2]) + 1}` : undefined
}

const byPosition = (rows: ScheduleRow[], currentIndex: number, nextId?: string) => (rowId: string): ShiftState => {
  const i = rows.findIndex((r) => r.id === rowId)
  if (i === currentIndex) return 'now'
  if (rowId === nextId) return 'next'
  return i < currentIndex ? 'done' : 'later'
}

/** Is a hand-picked shift still in force? See the rules at the top of this file. */
function manualRow(s: Pick<Schedule, 'rows' | 'live' | 'mode'>, now?: Date): number {
  if (!s.live) return -1
  const index = s.rows.findIndex((r) => r.id === s.live!.currentRowId)
  if (index < 0) return -1
  if (s.mode === 'time' && now) {
    const setAt = Date.parse(s.live.setAt)
    const t = now.getTime()
    // Another shift was due to start after the pick was made: the clock takes over again.
    if (s.rows.some((r) => r.id !== s.live!.currentRowId && r.start && Date.parse(r.start) > setAt && Date.parse(r.start) <= t)) return -1
  }
  return index
}

export function liveRows(s: Pick<Schedule, 'rows' | 'live' | 'mode'> & { day?: string }, ctx: LiveContext = {}): LiveRows {
  const { rows } = s
  // A schedule only runs on its own day. Before it, nothing has started; after it, everything is done.
  if (ctx.today && s.day && s.day !== ctx.today) return { stateOf: () => (s.day! < ctx.today! ? 'done' : 'later') }

  const picked = manualRow(s, ctx.now)
  if (picked >= 0) {
    const next = rows[picked + 1]
    return { current: rows[picked], next, source: 'manual', stateOf: byPosition(rows, picked, next?.id) }
  }

  if (s.mode === 'match' && ctx.match) {
    const index = rows.findIndex((r) => rowCoversMatch(r, ctx.match!))
    if (index >= 0) {
      const next = rows[index + 1]
      return { current: rows[index], next, source: 'match', stateOf: byPosition(rows, index, next?.id) }
    }
    // Between shifts (or before the first / after the last): the next one is the first that starts later.
    const m = parseMatch(ctx.match)
    const startsAfter = (r: ScheduleRow) => {
      const from = r.matchFrom ? parseMatch(r.matchFrom) : null
      return Boolean(from && m.n !== null && from.n !== null && from.prefix === m.prefix && from.n > m.n)
    }
    const nextIndex = rows.findIndex(startsAfter)
    // Only numbered matches of the same series tell us whether the rows are behind us.
    const known = rows.some((r) => r.matchFrom && parseMatch(r.matchFrom).prefix === m.prefix && m.n !== null)
    const doneBefore = nextIndex >= 0 ? nextIndex : known ? rows.length : 0
    return {
      next: rows[nextIndex],
      source: 'match',
      stateOf: (rowId) => {
        const i = rows.findIndex((r) => r.id === rowId)
        return i === nextIndex ? 'next' : i < doneBefore ? 'done' : 'later'
      },
    }
  }

  if (s.mode === 'time' && ctx.now) {
    const t = ctx.now.getTime()
    const timed = rows.filter((r) => r.start && r.end)
    const current = timed.find((r) => Date.parse(r.start!) <= t && t < Date.parse(r.end!))
    const next = timed.filter((r) => Date.parse(r.start!) > t).sort((a, b) => Date.parse(a.start!) - Date.parse(b.start!))[0]
    return {
      current,
      next,
      source: 'clock',
      stateOf: (rowId) => {
        if (rowId === current?.id) return 'now'
        if (rowId === next?.id) return 'next'
        const r = rows.find((x) => x.id === rowId)
        return r?.end && Date.parse(r.end) <= t ? 'done' : 'later'
      },
    }
  }

  return { stateOf: () => 'later' }
}
