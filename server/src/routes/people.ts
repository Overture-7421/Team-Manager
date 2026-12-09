import { Router } from 'express'
import { can, fullName, peopleReferenced, personSchema, type Person } from '@overture/shared'
import { events, people, schedules } from '../stores.ts'
import { HttpError, actorFrom, authorize, notFound, parse, requireActor } from '../http.ts'

export const peopleRouter = Router()

/**
 * Listing is open while there is no auth: the sign-in screen needs it to
 * offer the "sign in as" picker. Lock this down when real auth lands.
 *
 * Only coaches and mentors get the full roster. Everyone else (students, the
 * sign-in screen) gets names and team membership only, enough to render
 * schedules, without emails or experience levels.
 */
peopleRouter.get('/', (req, res) => {
  const actor = actorFrom(req)
  const all = people.all()
  res.json(can(actor, 'roster.view') ? all : all.map(publicView))
})

function publicView(p: Person): Person {
  // Still shaped like a Person so clients need no second type; sensitive fields blanked.
  const { level: _l, ...rest } = p
  return { ...rest, email: '' }
}

peopleRouter.put('/:id', (req, res) => {
  const actor = requireActor(req)
  const next = parse(personSchema, { ...(req.body as object), id: req.params.id })
  const existing = people.get(next.id)

  if (existing) {
    authorize(actor, 'roster.edit', { programs: existing.programs, role: existing.role })
    if (existing.role !== next.role) authorize(actor, 'roster.changeRole')
    // Mentors cannot promote someone into a program they do not belong to.
    if (actor.role === 'mentor' && next.programs.some((p) => !actor.programs.includes(p))) {
      throw new HttpError(403, 'You can only assign your own programs')
    }
  } else {
    authorize(actor, 'roster.create')
    if (next.role !== 'student') authorize(actor, 'roster.changeRole')
  }

  const emailClash = people.all().find((p) => p.email === next.email && p.id !== next.id)
  if (emailClash) throw new HttpError(409, 'Another member already uses that email')

  res.status(existing ? 200 : 201).json(people.put(next))
})

peopleRouter.delete('/:id', (req, res) => {
  const actor = requireActor(req)
  authorize(actor, 'roster.delete')
  const id = req.params.id
  if (!people.get(id)) throw notFound('Person')
  if (id === actor.id) throw new HttpError(400, "You can't remove yourself")
  // Schedules are a record of who was where. Someone who appears on one is marked inactive, never deleted.
  const used = schedules.all().filter((s) => peopleReferenced(s).has(id)).length
  if (used) throw new HttpError(409, `${fullName(people.get(id)!)} is on ${used} schedule${used === 1 ? '' : 's'}, so they can't be deleted. Mark them inactive instead.`)
  // Take them off any event's list of who is going.
  for (const e of events.all()) {
    if (e.participants?.includes(id)) {
      const left = e.participants.filter((p) => p !== id)
      events.put({ ...e, participants: left.length ? left : undefined })
    }
  }
  people.remove(id)
  res.status(204).end()
})
