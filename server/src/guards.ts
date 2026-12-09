import { can, dayPhase, fullName, type Action, type Person } from '@overture/shared'
import { events, people, seasons } from './stores.ts'
import { HttpError, forbidden } from './http.ts'

/**
 * Checks that depend on stored data, shared by the scheduling routes.
 * ("Today" is the server's local date.)
 */

/** Is the event's season archived? Archived seasons are read-only history. */
export function seasonArchived(eventId: string): boolean {
  const event = events.get(eventId)
  return Boolean(event && seasons.get(event.seasonId)?.archived)
}

/**
 * Like authorize(), for an action on a schedule (or on an event's day-of state).
 *   - An archived season is read-only for everyone.
 *   - Once a day is over its schedules are a record; only a coach can change them.
 */
export function authorizeSchedule(actor: Person, action: Action, at: { eventId: string; day?: string }) {
  const archived = seasonArchived(at.eventId)
  const dayDone = at.day ? dayPhase(at.day) === 'done' : false
  if (can(actor, action, { archived, dayDone })) return
  if (archived && can(actor, action, { dayDone })) throw new HttpError(409, 'That season is archived, so nothing in it can be changed. A coach can un-archive it on the Seasons page.')
  if (dayDone && can(actor, action)) throw forbidden('That day is over. Only a coach can change its schedules.')
  throw forbidden(`Your role cannot ${action}`)
}

/** Only people who are still on the team can be given a shift. */
export function requireActivePerson(id: string, what = 'assigned'): Person {
  const person = people.get(id)
  if (!person) throw new HttpError(400, `Someone you ${what} is no longer on the roster`)
  if (!person.active) throw new HttpError(400, `${fullName(person)} is inactive and can't be ${what}. Reactivate them on the roster first.`)
  return person
}
