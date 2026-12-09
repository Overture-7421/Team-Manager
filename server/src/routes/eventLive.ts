import { Router } from 'express'
import { eventLiveRequestSchema, localYmd, normalizeMatch, type EventLive } from '@overture/shared'
import { eventLive, events, schedules } from '../stores.ts'
import { HttpError, notFound, parse, requireActor } from '../http.ts'
import { authorizeSchedule } from '../guards.ts'

/**
 * The event-wide "current match". Set once on the Live board, it tells every
 * match schedule of the event which shift is on now (see shared/src/live.ts).
 * Anyone signed in may read it: students see "on now" on published schedules.
 */
export const eventLiveRouter = Router()

eventLiveRouter.get('/', (req, res) => {
  requireActor(req)
  res.json(eventLive.all())
})

/** Set the current match, or clear it with null. */
eventLiveRouter.post('/:eventId', (req, res) => {
  const actor = requireActor(req)
  const event = events.get(req.params.eventId)
  if (!event) throw notFound('Event')
  authorizeSchedule(actor, 'schedule.setLive', { eventId: event.id })
  const { currentMatch } = parse(eventLiveRequestSchema, req.body)
  // Live only runs on a day of the event. (Clearing is always allowed.)
  const today = localYmd()
  if (currentMatch && (today < event.startDate || today > event.endDate)) throw new HttpError(400, `${event.name} is not happening today, so it cannot be run live`)
  const now = new Date().toISOString()

  // The match is the source of truth again: drop shifts picked by hand on this event's match schedules.
  for (const s of schedules.all()) {
    if (s.eventId === event.id && s.mode === 'match' && s.live) schedules.put({ ...s, live: undefined, updatedAt: now })
  }

  if (!currentMatch) {
    eventLive.remove(event.id)
    res.json(null)
    return
  }
  // "14" and "Q14" are the same match; store one spelling.
  const record: EventLive = { id: event.id, currentMatch: normalizeMatch(currentMatch), setBy: actor.id, setAt: now }
  res.json(eventLive.put(record))
})
