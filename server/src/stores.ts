import type { EventLive, TeamEvent, Person, Schedule, Season } from '@overture/shared'
import { createStore } from './db.ts'

export const people = createStore<Person>('people', (p) => ({ email: p.email }))
export const seasons = createStore<Season>('seasons')
export const events = createStore<TeamEvent>('events', (e) => ({ season_id: e.seasonId }))
export const schedules = createStore<Schedule>('schedules', (s) => ({ event_id: s.eventId, status: s.status }))
/** One record per event (id = the event's id): its current match, set on the Live board. */
export const eventLive = createStore<EventLive>('event_live')

