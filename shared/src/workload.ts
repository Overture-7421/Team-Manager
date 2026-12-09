import { parseMatch } from './clashes'
import { bookedInRow, type Schedule, type ScheduleRow } from './scheduling'

/**
 * Workload: people booked for too many shifts in a row without a break,
 * counted across all the schedules of one day (typically pit and scouting).
 *
 * Like clashes, this is a warning for whoever is planning. It never blocks
 * saving or publishing.
 */

/** More than this many shifts back to back is flagged. */
export const MAX_SHIFTS_IN_A_ROW = 2

export interface ShiftRef {
  scheduleId: string
  rowId: string
}

export interface Streak {
  personId: string
  /** The back-to-back shifts, in order. Always more than the limit. */
  shifts: ShiftRef[]
}

interface Span {
  ref: ShiftRef
  /** Which line of numbers this span is on: "time", or the match series ("q", "sf"...). */
  series: string
  from: number
  to: number
}

function spanOf(s: Schedule, row: ScheduleRow): Span | undefined {
  const ref = { scheduleId: s.id, rowId: row.id }
  if (s.mode === 'time') {
    if (!row.start || !row.end) return undefined
    return { ref, series: 'time', from: Date.parse(row.start), to: Date.parse(row.end) }
  }
  const from = row.matchFrom || row.label
  if (!from) return undefined
  const a = parseMatch(from)
  const b = parseMatch(row.matchTo || from)
  if (a.n === null || b.n === null || a.prefix !== b.prefix) return undefined
  return { ref, series: a.prefix, from: Math.min(a.n, b.n), to: Math.max(a.n, b.n) }
}

/** Does `next` start right where `prev` leaves off (or before)? Q5–Q8 then Q9; 9:00–10:00 then 10:00. */
function backToBack(prev: Span, next: Span): boolean {
  return prev.series === 'time' ? next.from <= prev.to : next.from <= prev.to + 1
}

/**
 * Find everyone with more than `limit` shifts in a row. Pass the schedules of
 * ONE day of one event. People marked absent do not count; replacements do.
 * Schedules by match and schedules by time are counted separately, because a
 * match has no clock time.
 */
export function findStreaks(schedules: Schedule[], limit: number = MAX_SHIFTS_IN_A_ROW): Streak[] {
  const byPerson = new Map<string, Span[]>()
  for (const s of schedules) {
    for (const row of s.rows) {
      const span = spanOf(s, row)
      if (!span) continue
      for (const personId of new Set(bookedInRow(row))) byPerson.set(personId, [...(byPerson.get(personId) ?? []), span])
    }
  }

  const streaks: Streak[] = []
  for (const [personId, spans] of byPerson) {
    for (const series of new Set(spans.map((x) => x.series))) {
      const line = spans.filter((x) => x.series === series).sort((a, b) => a.from - b.from || a.to - b.to)
      let run: Span[] = []
      let reach = -Infinity
      const close = () => {
        if (run.length > limit) streaks.push({ personId, shifts: run.map((x) => x.ref) })
      }
      for (const span of line) {
        if (run.length && backToBack({ ...run[0], to: reach }, span)) {
          run.push(span)
          reach = Math.max(reach, span.to)
        } else {
          close()
          run = [span]
          reach = span.to
        }
      }
      close()
    }
  }
  return streaks
}
