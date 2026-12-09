/**
 * Scheduling model
 *
 *   Season (core)
 *     └─ Event (core)   belongs to the season under one program category.
 *        └─ Schedule    N per event, each on ONE day of the event. Kind = pit | scouting | general.
 *                       A day has at most one pit and one scouting schedule; general ones are unlimited.
 *                       Draft until a coach publishes.
 *                       A spreadsheet: rows are shifts, columns are positions,
 *                       each cell holds one person.
 *           ├─ Column   a position, e.g. "Pit 1", "Red 1", "Booth"
 *           └─ Row      a shift: a match ("Q12"), a range of matches ("Q5–Q12"), or a time block
 */

import { AREAS, AREA_LABEL, EXPERIENCE_LEVELS, type Area, type ExperienceLevel, type Person } from './types'

/** "general" is for events that are not competitions (outreach, demos, fundraisers...). */
export const SCHEDULE_KINDS = ['pit', 'scouting', 'general'] as const
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number]
export const SCHEDULE_KIND_LABEL: Record<ScheduleKind, string> = {
  pit: 'Pit schedule',
  scouting: 'Scouting schedule',
  general: 'General schedule',
}

/** How rows are defined: by match number or by time block. */
export const SCHEDULE_MODES = ['match', 'time'] as const
export type ScheduleMode = (typeof SCHEDULE_MODES)[number]
export const SCHEDULE_MODE_LABEL: Record<ScheduleMode, string> = {
  match: 'By match',
  time: 'By time',
}

export const SCHEDULE_STATUSES = ['draft', 'published'] as const
export type ScheduleStatus = (typeof SCHEDULE_STATUSES)[number]

export interface ScheduleColumn {
  id: string
  /** Position name: "Pit 1", "Red 1", "Booth lead"... */
  label: string
  /** Who the position is meant for. Missing = anyone. */
  requires?: PositionRequirement
}

/**
 * What a position asks of the student in it: one or more areas, one or more
 * experience levels, or both. A student fits when their area is one of the
 * areas AND their level is one of the levels; a part left out asks nothing.
 *
 * It is a rule for the plan: a student who does not fit cannot be put in the
 * position, and a schedule cannot be published while someone on it does not
 * fit (a requirement can be tightened after people were placed). The one
 * exception is the day itself: whoever covers for a no-show is a replacement,
 * and any active person can be one.
 */
export interface PositionRequirement {
  /** Any of these areas. Missing = any area. */
  areas?: Area[]
  /** Any of these levels. Missing = any level, including "not set". */
  levels?: ExperienceLevel[]
}

/**
 * The requirement in its one stored shape: lists in the standard order, and a
 * part dropped when it is empty or names every choice (which asks nothing).
 * Undefined when nothing is asked at all.
 */
export function cleanRequirement(r: PositionRequirement | undefined): PositionRequirement | undefined {
  const areas = AREAS.filter((a) => r?.areas?.includes(a))
  const levels = EXPERIENCE_LEVELS.filter((l) => r?.levels?.includes(l))
  const askArea = areas.length > 0 && areas.length < AREAS.length
  const askLevel = levels.length > 0 && levels.length < EXPERIENCE_LEVELS.length
  if (!askArea && !askLevel) return undefined
  return { ...(askArea ? { areas } : {}), ...(askLevel ? { levels } : {}) }
}

/** "Level 2+", "Level 1–2", "Level 1, 3": the shortest honest way to say which levels. */
function levelsLabel(levels: ExperienceLevel[]): string {
  const l = [...levels].sort()
  const top = EXPERIENCE_LEVELS[EXPERIENCE_LEVELS.length - 1]
  const run = l.every((n, i) => i === 0 || n === l[i - 1] + 1)
  if (l.length === 1) return `Level ${l[0]}`
  if (run && l[l.length - 1] === top) return `Level ${l[0]}+`
  if (run) return `Level ${l[0]}–${l[l.length - 1]}`
  return `Level ${l.join(', ')}`
}

/** "Mechanical, Software · Level 2+", or "" when the position is open to anyone. */
export function requirementLabel(r: PositionRequirement | undefined): string {
  const c = cleanRequirement(r)
  if (!c) return ''
  return [c.areas ? c.areas.map((a) => AREA_LABEL[a]).join(', ') : null, c.levels ? levelsLabel(c.levels) : null].filter(Boolean).join(' · ')
}

/**
 * Why a person does not fit a position ("is in Software", "is level 1"), or
 * undefined when they fit. Requirements are about students: mentors and
 * coaches always fit. A student with no level set does not meet a level
 * requirement, so missing information shows up instead of passing silently.
 */
export function requirementGap(person: Pick<Person, 'role' | 'area' | 'level'>, r: PositionRequirement | undefined): string | undefined {
  const c = cleanRequirement(r)
  if (!c || person.role !== 'student') return undefined
  const gaps: string[] = []
  if (c.areas && !(person.area && c.areas.includes(person.area))) gaps.push(person.area ? `is in ${AREA_LABEL[person.area]}` : 'has no area')
  if (c.levels && !(person.level && c.levels.includes(person.level))) gaps.push(person.level ? `is level ${person.level}` : 'has no level set')
  return gaps.length ? gaps.join(' and ') : undefined
}

/** Attendance record for one cell: the assigned person did not show up. */
export interface Absence {
  /** Who covered the shift instead, if anyone. */
  replacementId?: string
  note?: string
  markedBy: string
  markedAt: string
}

export interface ScheduleRow {
  id: string
  /** Optional note, e.g. "Lunch", "Alliance selection". (Legacy match rows stored the match here.) */
  label?: string
  /** Match mode: the first match of the shift ("Q5", "SF1-2") and, for a range, the last one ("Q12"). */
  matchFrom?: string
  matchTo?: string
  /** Time mode: ISO datetimes. */
  start?: string
  end?: string
  /** columnId -> personId. Missing key = empty cell. */
  assignments: Record<string, string>
  /** columnId -> absence, for cells whose assigned person failed to attend. */
  absences?: Record<string, Absence>
  notes?: string
}

export interface Schedule {
  id: string
  eventId: string
  /** The day of the event this schedule is for (YYYY-MM-DD, within the event's dates). */
  day: string
  kind: ScheduleKind
  mode: ScheduleMode
  /** Optional, e.g. "Saturday" or "Quals day 1". Defaults to the kind label. */
  title?: string
  status: ScheduleStatus
  columns: ScheduleColumn[]
  rows: ScheduleRow[]
  /**
   * The version students see while newer changes wait for a coach. Present only when
   * status is "draft" and an earlier version was published: see "Draft, published, and changes pending" in context/domain.md.
   */
  published?: PublishedVersion
  /** A shift picked by hand on the Live board. Normally "on now" is derived: see live.ts. */
  live?: LiveState
  createdBy: string
  createdAt: string
  updatedAt: string
  publishedBy?: string
  publishedAt?: string
}

export interface LiveState {
  /** The row (shift) picked by hand as on now. */
  currentRowId: string
  setBy: string
  setAt: string
}

/** Today as YYYY-MM-DD in the local timezone of whoever is asking (browser or server). */
export function localYmd(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * Where a schedule's day stands against today:
 *   upcoming  it can be planned, but not run
 *   today     it can be planned and run (Live)
 *   done      it is a record; only a coach can change anything on it
 */
export type DayPhase = 'upcoming' | 'today' | 'done'
export function dayPhase(day: string, today: string = localYmd()): DayPhase {
  return day < today ? 'done' : day === today ? 'today' : 'upcoming'
}

/** Kinds that a day can hold only one of. General schedules can run side by side. */
export const ONE_PER_DAY: readonly ScheduleKind[] = ['pit', 'scouting']

/**
 * A day of an event holds at most one pit schedule and one scouting schedule,
 * so there is never a question of which one is running. Returns the schedule
 * that already occupies the slot `candidate` wants, if any.
 */
export function daySlotConflict<T extends Pick<Schedule, 'id' | 'eventId' | 'day' | 'kind'>>(candidate: Pick<Schedule, 'id' | 'eventId' | 'day' | 'kind'>, all: T[]): T | undefined {
  if (!ONE_PER_DAY.includes(candidate.kind)) return undefined
  return all.find((s) => s.id !== candidate.id && s.eventId === candidate.eventId && s.day === candidate.day && s.kind === candidate.kind)
}

/** Starting positions for a new schedule; users can rename, add or remove them. */
export function defaultColumnLabels(kind: ScheduleKind): string[] {
  switch (kind) {
    case 'pit':
      // The pit crew rotates through numbered spots; drive-team roles are not what a pit schedule is about.
      return ['Pit 1', 'Pit 2', 'Pit 3', 'Pit 4', 'Pit 5']
    case 'scouting':
      return ['Red 1', 'Red 2', 'Red 3', 'Blue 1', 'Blue 2', 'Blue 3']
    case 'general':
      return ['Lead', 'Helper 1', 'Helper 2']
  }
}

/** One cell whose person does not fit what the position asks for. */
export interface Misfit {
  rowId: string
  colId: string
  personId: string
  /** "is in Software", "is level 1"... */
  gap: string
}

/** Every assigned cell whose person does not fit the position. Replacements are not looked at: they are exempt. */
export function findMisfits(s: Pick<Schedule, 'rows' | 'columns'>, personOf: (id: string) => Pick<Person, 'role' | 'area' | 'level'> | undefined): Misfit[] {
  const out: Misfit[] = []
  for (const col of s.columns) {
    if (!col.requires) continue
    for (const row of s.rows) {
      const personId = row.assignments[col.id]
      const person = personId ? personOf(personId) : undefined
      const gap = person && requirementGap(person, col.requires)
      if (personId && gap) out.push({ rowId: row.id, colId: col.id, personId, gap })
    }
  }
  return out
}

/** Sensible default row mode for a kind: competitions run on matches, everything else on the clock. */
export function defaultMode(kind: ScheduleKind): ScheduleMode {
  return kind === 'general' ? 'time' : 'match'
}

/** Distinct people assigned anywhere in a schedule. */
export function peopleInSchedule(s: Pick<Schedule, 'rows'>): Set<string> {
  return new Set(s.rows.flatMap((r) => Object.values(r.assignments)))
}

/**
 * People actually expected to work a row: assigned people who were not marked
 * absent, plus anyone covering as a replacement.
 */
export function bookedInRow(row: ScheduleRow): string[] {
  const out: string[] = []
  for (const [colId, personId] of Object.entries(row.assignments)) {
    const absence = row.absences?.[colId]
    if (!absence) out.push(personId)
    else if (absence.replacementId) out.push(absence.replacementId)
  }
  return out
}

/** "Q5" or "Q5–Q12" for match rows; falls back to the legacy label. */
export function matchLabel(row: Pick<ScheduleRow, 'matchFrom' | 'matchTo' | 'label'>): string {
  const from = row.matchFrom || row.label || ''
  return row.matchTo && row.matchTo !== from ? `${from}–${row.matchTo}` : from
}

/**
 * A schedule can only be published when it is complete: it has at least one
 * row and one position, and every cell has someone assigned.
 */
export function scheduleCompleteness(s: Pick<Schedule, 'rows' | 'columns'>): { complete: boolean; emptyCells: number; reason?: string } {
  if (s.columns.length === 0) return { complete: false, emptyCells: 0, reason: 'It has no positions' }
  if (s.rows.length === 0) return { complete: false, emptyCells: 0, reason: 'It has no rows' }
  let emptyCells = 0
  for (const r of s.rows) for (const c of s.columns) if (!r.assignments[c.id]) emptyCells++
  if (emptyCells > 0) return { complete: false, emptyCells, reason: `${emptyCells} empty cell${emptyCells === 1 ? '' : 's'}` }
  return { complete: true, emptyCells: 0 }
}

/** The content of a schedule as it was last published. */
export interface PublishedVersion {
  title?: string
  day: string
  mode: ScheduleMode
  columns: ScheduleColumn[]
  rows: ScheduleRow[]
  publishedBy?: string
  publishedAt?: string
}

/** Freeze a schedule's current content as its published version. */
export function snapshotOf(s: Schedule): PublishedVersion {
  return { title: s.title, day: s.day, mode: s.mode, columns: s.columns, rows: s.rows, publishedBy: s.publishedBy, publishedAt: s.publishedAt }
}

/** A published version exists, and the working copy has changes a coach has not approved yet. */
export function hasPendingChanges(s: Pick<Schedule, 'status' | 'published'>): boolean {
  return s.status === 'draft' && Boolean(s.published)
}

/** Can students see this schedule (its published version) at all? */
export function visibleToStudents(s: Pick<Schedule, 'status' | 'published'>): boolean {
  return s.status === 'published' || Boolean(s.published)
}

/**
 * The schedule exactly as a student should receive it: the published version,
 * never the unapproved working copy. Undefined when nothing was ever published.
 */
export function studentVersion(s: Schedule): Schedule | undefined {
  if (s.status === 'published') return s
  if (!s.published) return undefined
  const { published, ...rest } = s
  return { ...rest, ...published, status: 'published' }
}

/** Everyone a schedule refers to: assigned, covering as a replacement, in the working copy or the published version. */
export function peopleReferenced(s: Pick<Schedule, 'rows' | 'published'>): Set<string> {
  const out = new Set<string>()
  for (const r of [...s.rows, ...(s.published?.rows ?? [])]) {
    for (const p of Object.values(r.assignments)) out.add(p)
    for (const a of Object.values(r.absences ?? {})) if (a.replacementId) out.add(a.replacementId)
  }
  return out
}
