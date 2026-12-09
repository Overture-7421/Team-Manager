import { Router } from 'express'
import { can, dayInfoRequestSchema, dayPhase, eventSchema, hasDayInfo, participantsRequestSchema, type DayInfo } from '@overture/shared'
import { events, people, schedules, seasons } from '../stores.ts'
import { HttpError, authorize, forbidden, notFound, parse, requireActor } from '../http.ts'
import { seasonArchived } from '../guards.ts'

export const eventsRouter = Router()

eventsRouter.get('/', (req, res) => {
  requireActor(req)
  const seasonId = req.query.seasonId
  const all = events.all()
  res.json(typeof seasonId === 'string' ? all.filter((e) => e.seasonId === seasonId) : all)
})

eventsRouter.put('/:id', (req, res) => {
  const actor = requireActor(req)
  authorize(actor, 'event.manage')
  const existing = events.get(req.params.id)
  const next = parse(eventSchema, {
    ...(req.body as object),
    id: req.params.id,
    // Audit fields are server-owned. So is day info: it has its own endpoint and its own permission.
    days: existing?.days,
    participants: existing?.participants,
    createdBy: existing?.createdBy ?? actor.id,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  })
  // Moving an event out of an archived season would change that season's history.
  if (existing && seasonArchived(existing.id)) throw new HttpError(409, 'That season is archived, so its events cannot be changed')
  const season = seasons.get(next.seasonId)
  if (!season) throw notFound('Season')
  if (season.archived) throw new HttpError(400, 'That season is archived')
  // An event is filed under one program category of the season, so that program must be part of it.
  if (!season.programs[next.program]) throw new HttpError(400, `${next.program} is not part of the season "${season.name}"`)
  // Schedules belong to a day of the event, so the dates cannot shrink away from under them.
  const stranded = schedules.all().filter((s) => s.eventId === next.id && (s.day < next.startDate || s.day > next.endDate))
  if (stranded.length) {
    throw new HttpError(409, `${stranded.length} schedule${stranded.length === 1 ? ' is' : 's are'} on a day outside those dates. Move or delete ${stranded.length === 1 ? 'it' : 'them'} first.`)
  }
  // Day info for days that are no longer part of the event goes with them.
  if (next.days) {
    const kept = Object.fromEntries(Object.entries(next.days).filter(([day]) => day >= next.startDate && day <= next.endDate))
    next.days = Object.keys(kept).length ? kept : undefined
  }
  res.status(existing ? 200 : 201).json(events.put(next))
})

/**
 * Set the logistics for one day of an event (shirt, meeting time, what to
 * bring, notes). Mentors can do this too, unlike the rest of the event.
 * Everyone who can see the event sees it at once: there is no draft step.
 */
eventsRouter.put('/:id/days/:day', (req, res) => {
  const actor = requireActor(req)
  const event = events.get(req.params.id)
  if (!event) throw notFound('Event')
  const day = req.params.day
  if (day < event.startDate || day > event.endDate) throw new HttpError(400, `${day} is not one of the days of "${event.name}"`)
  const archived = seasonArchived(event.id)
  const dayDone = dayPhase(day) === 'done'
  if (!can(actor, 'event.editDayInfo', { archived, dayDone })) {
    if (archived && can(actor, 'event.editDayInfo', { dayDone })) throw new HttpError(409, 'That season is archived, so nothing in it can be changed')
    throw forbidden(dayDone && can(actor, 'event.editDayInfo') ? 'That day is over. Only a coach can change its information.' : 'Your role cannot edit day information')
  }
  const input = parse(dayInfoRequestSchema, req.body)
  const days = { ...(event.days ?? {}) }
  if (hasDayInfo(input)) {
    const info: DayInfo = { updatedBy: actor.id, updatedAt: new Date().toISOString() }
    for (const [key, value] of Object.entries(input)) if (value) Object.assign(info, { [key]: value })
    days[day] = info
  } else {
    delete days[day] // everything cleared
  }
  res.json(events.put({ ...event, days: Object.keys(days).length ? days : undefined }))
})

/**
 * Set who is going to an event. Like day info, mentors can do this, and it is
 * visible at once. It only narrows who is offered when building schedules; it
 * never removes anyone from a schedule.
 */
eventsRouter.put('/:id/participants', (req, res) => {
  const actor = requireActor(req)
  const event = events.get(req.params.id)
  if (!event) throw notFound('Event')
  const archived = seasonArchived(event.id)
  const dayDone = dayPhase(event.endDate) === 'done' // the whole event is over
  if (!can(actor, 'event.editParticipants', { archived, dayDone })) {
    if (archived && can(actor, 'event.editParticipants', { dayDone })) throw new HttpError(409, 'That season is archived, so nothing in it can be changed')
    throw forbidden(dayDone && can(actor, 'event.editParticipants') ? 'That event is over. Only a coach can change who went.' : 'Your role cannot edit who is going')
  }
  const { participants } = parse(participantsRequestSchema, req.body)
  const unique = [...new Set(participants)]
  for (const id of unique) if (!people.get(id)) throw new HttpError(400, 'Someone on that list is no longer on the roster')
  res.json(events.put({ ...event, participants: unique.length ? unique : undefined }))
})

eventsRouter.delete('/:id', (req, res) => {
  const actor = requireActor(req)
  authorize(actor, 'event.manage')
  if (!events.get(req.params.id)) throw notFound('Event')
  if (seasonArchived(req.params.id)) throw new HttpError(409, 'That season is archived, so its events cannot be deleted')
  events.remove(req.params.id) // schedules cascade
  res.status(204).end()
})
