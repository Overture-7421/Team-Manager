import type { Person, Program, Role } from './types'

/**
 * Central permission rules, used by the web app (to show/hide UI) and by the
 * server (to enforce). Modules call `can()` instead of checking roles directly.
 *
 * Summary:
 *   Coach   - everything. Only role that manages seasons, events, roles, and publishes schedules.
 *   Mentor  - sees core (roster, events); edits students in shared programs; creates/edits schedules.
 *   Student - modules only, read-only. No core pages; sees only published schedules.
 */
export type Action =
  | 'core.view'
  | 'roster.view'
  | 'roster.create'
  | 'roster.edit'
  | 'roster.delete'
  | 'roster.changeRole'
  | 'season.manage'
  | 'event.view'
  | 'event.manage'
  | 'event.editDayInfo'
  | 'event.editParticipants'
  | 'schedule.viewDrafts'
  | 'schedule.create'
  | 'schedule.edit'
  | 'schedule.delete'
  | 'schedule.publish'
  | 'schedule.markAttendance'
  | 'schedule.setLive'

export interface ActionTarget {
  programs?: Program[]
  role?: Role
  /** Schedules: the schedule's day is over (before today). A finished day is a record; only coaches change it. */
  dayDone?: boolean
  /** The season this belongs to is archived: its events and schedules are read-only for everyone. */
  archived?: boolean
}

const ROLE_RANK: Record<Role, number> = { student: 0, mentor: 1, coach: 2 }

export function atLeast(role: Role, min: Role) {
  return ROLE_RANK[role] >= ROLE_RANK[min]
}

export function can(user: Person | null | undefined, action: Action, target?: ActionTarget): boolean {
  if (!user) return false
  const r = user.role
  // An archived season is history. Nothing in it changes until a coach un-archives the season.
  if (target?.archived && (action === 'event.manage' || (action.startsWith('schedule.') && action !== 'schedule.viewDrafts'))) return false
  switch (action) {
    case 'roster.changeRole':
    case 'roster.delete':
    case 'season.manage':
    case 'event.manage':
    case 'schedule.publish':
    case 'schedule.delete':
      return r === 'coach'

    case 'core.view':
    case 'roster.view':
    case 'event.view':
    case 'roster.create':
    case 'schedule.viewDrafts':
      return atLeast(r, 'mentor')

    case 'event.editParticipants':
    case 'event.editDayInfo':
      // Logistics (shirt, meeting time, who is going) are prepared by mentors too. A finished day is a record.
      if (target?.archived) return false
      return target?.dayDone ? r === 'coach' : atLeast(r, 'mentor')

    case 'schedule.create':
    case 'schedule.edit':
    case 'schedule.markAttendance':
    case 'schedule.setLive':
      // Once a day is over its schedules are a record of what happened: coaches only.
      return target?.dayDone ? r === 'coach' : atLeast(r, 'mentor')

    case 'roster.edit':
      if (r === 'coach') return true
      if (r === 'mentor') {
        // Mentors can edit students in a program they share.
        if (target?.role && target.role !== 'student') return false
        return sharesProgram(user.programs, target?.programs)
      }
      return false
  }
}

function sharesProgram(a: Program[], b?: Program[]) {
  if (!b || b.length === 0) return true
  return a.some((p) => b.includes(p))
}
