/** Domain types shared by the web app and the server. */

export const ROLES = ['coach', 'mentor', 'student'] as const
export type Role = (typeof ROLES)[number]

export const PROGRAMS = ['FRC', 'FTC', 'FLL'] as const
export type Program = (typeof PROGRAMS)[number]

export const PROGRAM_INFO: Record<Program, { label: string; team: string }> = {
  FRC: { label: 'FRC', team: 'Overture 7421' },
  FTC: { label: 'FTC', team: 'Overture 23619' },
  FLL: { label: 'FLL', team: 'Overture FLL' },
}

export const ROLE_LABEL: Record<Role, string> = {
  coach: 'Coach',
  mentor: 'Mentor',
  student: 'Student',
}

/** The area of the team a member works in. */
export const AREAS = ['software', 'mechanical', 'marketing', 'business'] as const
export type Area = (typeof AREAS)[number]

export const AREA_LABEL: Record<Area, string> = {
  software: 'Software',
  mechanical: 'Mechanical',
  marketing: 'Marketing',
  business: 'Business',
}

/** How experienced a student is: 1 is new to the team, 3 is the most experienced. */
export const EXPERIENCE_LEVELS = [1, 2, 3] as const
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number]

export interface Person {
  id: string
  firstName: string
  lastName: string
  email: string
  role: Role
  /** A person can belong to more than one program (e.g. a mentor for FRC and FTC). */
  programs: Program[]
  /** Required for students; optional for mentors and coaches. */
  area?: Area
  /** Students only: experience level, 1 (new) to 3 (most experienced). Not set means nobody has said yet. */
  level?: ExperienceLevel
  active: boolean
  createdAt: string
}

/**
 * A Season is the top-level folder every module files its data under
 * (events, schedules, later: inventory, budgets...). One season covers all
 * three programs; each program has its own start/end dates inside it because
 * FRC, FTC and FLL calendars differ. Seasons are created by coaches and are
 * not tied to a calendar year.
 */
export interface ProgramSeasonDates {
  /** ISO dates (YYYY-MM-DD). */
  startDate?: string
  endDate?: string
}

export interface Season {
  id: string
  name: string
  /** Per-program date ranges. A program missing here is not part of this season. */
  programs: Partial<Record<Program, ProgramSeasonDates>>
  /** Closed seasons are read-only history. */
  archived: boolean
  createdAt: string
}

export function fullName(p: Pick<Person, 'firstName' | 'lastName'>) {
  return `${p.firstName} ${p.lastName}`.trim()
}

/**
 * An Event (competition, scrimmage, outreach day...) is a core record: it
 * belongs to a season under exactly one program category, and any module can
 * attach data to it (schedules today; travel, attendance, scouting later).
 * The category is for organisation only; people from any program can take part.
 */
export interface TeamEvent {
  id: string
  seasonId: string
  program: Program
  name: string
  /** ISO dates (YYYY-MM-DD). Events often span several days. */
  startDate: string
  endDate: string
  location?: string
  notes?: string
  /** What people need to know for each day of the event, keyed by day (YYYY-MM-DD). Shown on Game Day. */
  days?: Record<string, DayInfo>
  /**
   * Who is going to this event (person ids). Not everyone travels or is free, so
   * this narrows who is offered when building its schedules. Empty or missing
   * means no list was made: everyone is offered.
   */
  participants?: string[]
  createdBy: string
  createdAt: string
}

/**
 * Logistics for one day of an event: which shirt, when and where to meet,
 * what to bring. Every field is optional; empty ones are simply not shown.
 */
export interface DayInfo {
  shirt?: string
  /** Local clock time, "HH:MM". */
  arriveBy?: string
  meetAt?: string
  bring?: string
  notes?: string
  updatedBy: string
  updatedAt: string
}

/** The fields a person fills in, in the order they are shown. */
export const DAY_INFO_FIELDS = ['shirt', 'arriveBy', 'meetAt', 'bring', 'notes'] as const
export type DayInfoField = (typeof DAY_INFO_FIELDS)[number]
export const DAY_INFO_LABEL: Record<DayInfoField, string> = {
  shirt: 'Shirt',
  arriveBy: 'Be there by',
  meetAt: 'Meet at',
  bring: 'Bring',
  notes: 'Notes',
}

/** Has a list of who is going been made for this event? */
export function hasParticipantList(event: Pick<TeamEvent, 'participants'>): boolean {
  return Boolean(event.participants?.length)
}

/** Is this person going? Always true when the event has no list. */
export function isGoing(event: Pick<TeamEvent, 'participants'>, personId: string): boolean {
  return !hasParticipantList(event) || event.participants!.includes(personId)
}

/**
 * The programs to start from when picking people for an event. FRC and FTC
 * students routinely help at each other's events; FLL is a separate group, so
 * the two are not mixed unless someone asks for it.
 */
export function defaultProgramsFor(program: Program): Program[] {
  return program === 'FLL' ? ['FLL'] : ['FRC', 'FTC']
}

/** Does this day have anything filled in? */
export function hasDayInfo(info: Partial<Record<DayInfoField, string>> | undefined): boolean {
  return Boolean(info && DAY_INFO_FIELDS.some((f) => info[f]?.trim()))
}
