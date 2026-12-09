import { Router } from 'express'
import {
  SCHEDULE_KIND_LABEL,
  attendanceRequestSchema,
  can,
  dayPhase,
  daySlotConflict,
  findMisfits,
  fullName,
  hasPendingChanges,
  liveRequestSchema,
  normalizeMatch,
  requirementGap,
  requirementLabel,
  scheduleCompleteness,
  scheduleSchema,
  snapshotOf,
  studentVersion,
  type Absence,
  type Schedule,
  type ScheduleRow,
} from '@overture/shared'
import { events, people, schedules } from '../stores.ts'
import { HttpError, notFound, parse, requireActor } from '../http.ts'
import { authorizeSchedule, requireActivePerson } from '../guards.ts'

export const schedulesRouter = Router()

/**
 * Students only ever receive published content: a published schedule as it
 * is, or the last published version of one whose newer changes are still
 * waiting for a coach. Never a draft, never the unapproved working copy.
 */
schedulesRouter.get('/', (req, res) => {
  const actor = requireActor(req)
  const eventId = req.query.eventId
  let list = schedules.all()
  if (typeof eventId === 'string') list = list.filter((s) => s.eventId === eventId)
  if (!can(actor, 'schedule.viewDrafts')) list = list.flatMap((s) => studentVersion(s) ?? [])
  res.json(list)
})

/**
 * Attendance marks only make sense for the person they were made about, so on
 * a content save we keep a cell's absence only while the same person is still
 * assigned there (and the column still exists).
 */
function carryAbsences(rows: ScheduleRow[], columnIds: Set<string>, previous?: Schedule): ScheduleRow[] {
  return rows.map((row) => {
    const before = previous?.rows.find((r) => r.id === row.id)
    const kept: Record<string, Absence> = {}
    for (const [colId, absence] of Object.entries(before?.absences ?? {})) {
      if (columnIds.has(colId) && row.assignments[colId] && row.assignments[colId] === before?.assignments[colId]) kept[colId] = absence
    }
    const { absences: _ignored, ...rest } = row
    return Object.keys(kept).length ? { ...rest, absences: kept } : rest
  })
}

/**
 * Create or edit a schedule's content.
 *
 * Status is never taken from the body: it changes only through /publish,
 * /unpublish and /discard. Students never lose a published schedule because
 * of an edit:
 *   - a mentor's edit of a published schedule, or anyone's edit that leaves it
 *     incomplete, becomes a pending revision. The schedule's status goes to
 *     "draft" and the content as it was published is kept in `published`,
 *     which is what students keep receiving until a coach publishes again.
 *   - a coach's edit that keeps it complete stays published.
 * Attendance is never taken from the body either: see /attendance.
 */
schedulesRouter.put('/:id', (req, res) => {
  const actor = requireActor(req)
  const existing = schedules.get(req.params.id)
  const body = req.body as Partial<Schedule>
  const eventId = existing?.eventId ?? String(body.eventId ?? '')
  authorizeSchedule(actor, existing ? 'schedule.edit' : 'schedule.create', { eventId, day: existing?.day })

  const now = new Date().toISOString()
  const needsApproval = existing?.status === 'published' && actor.role !== 'coach'
  const status = needsApproval ? 'draft' : (existing?.status ?? 'draft')

  const next = parse(scheduleSchema, {
    ...body,
    id: req.params.id,
    status,
    // The version students see: frozen the moment a published schedule gets an unapproved edit.
    published: needsApproval ? snapshotOf(existing) : existing?.published,
    createdBy: existing?.createdBy ?? actor.id,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    publishedBy: status === 'published' ? existing?.publishedBy : undefined,
    publishedAt: status === 'published' ? existing?.publishedAt : undefined,
  })
  const event = events.get(next.eventId)
  if (!event) throw notFound('Event')
  if (next.day < event.startDate || next.day > event.endDate) throw new HttpError(400, `${next.day} is not one of the days of "${event.name}"`)
  authorizeSchedule(actor, existing ? 'schedule.edit' : 'schedule.create', { eventId: next.eventId, day: next.day }) // the day it is being saved onto
  // One pit and one scouting schedule per day. Checked when a schedule takes a slot (new, or moved to
  // another day or kind), so older data that already shares a slot can still be edited.
  if (!existing || existing.day !== next.day || existing.kind !== next.kind) {
    const clash = daySlotConflict(next, schedules.all())
    if (clash) throw new HttpError(409, `${event.name} already has a ${SCHEDULE_KIND_LABEL[next.kind].toLowerCase()} on ${next.day}. A day can have only one.`)
  }
  // Only people still on the team can be given a shift. Cells that already held someone are left alone.
  for (const row of next.rows) {
    const before = existing?.rows.find((r) => r.id === row.id)
    for (const [colId, personId] of Object.entries(row.assignments)) {
      if (before?.assignments[colId] === personId) continue
      requireActivePerson(personId)
      // Nobody is put in a position they do not fit. (Covering for a no-show goes through /attendance, which allows it.)
      const col = next.columns.find((c) => c.id === colId)
      const person = people.get(personId)
      const gap = person && requirementGap(person, col?.requires)
      if (person && col && gap) throw new HttpError(400, `${fullName(person)} ${gap}, and ${col.label} asks for ${requirementLabel(col.requires)}`)
    }
  }
  // Published always means complete, with everyone fitting their position. An edit that leaves empty cells,
  // or tightens a requirement past someone already placed (even a coach's), is not published: it waits as a
  // pending revision while students keep the good version.
  if (next.status === 'published' && existing && (!scheduleCompleteness(next).complete || findMisfits(next, (id) => people.get(id)).length > 0)) {
    next.status = 'draft'
    next.published = snapshotOf(existing)
    next.publishedBy = undefined
    next.publishedAt = undefined
  }
  // "14" and "Q14" are the same match; store one spelling so nobody has to wonder.
  next.rows = next.rows.map((r) => ({
    ...r,
    ...(r.matchFrom ? { matchFrom: normalizeMatch(r.matchFrom) } : {}),
    ...(r.matchTo ? { matchTo: normalizeMatch(r.matchTo) } : {}),
  }))
  next.rows = carryAbsences(next.rows, new Set(next.columns.map((c) => c.id)), existing)
  // The "on now" marker is server-owned too: keep it while its row still exists.
  next.live = existing?.live && next.rows.some((r) => r.id === existing.live!.currentRowId) ? existing.live : undefined
  res.status(existing ? 200 : 201).json(schedules.put(next))
})

/**
 * Day-of tracking: mark which shift is on now (or clear it with null). Like
 * attendance, it records what is happening and never changes draft/published.
 */
schedulesRouter.post('/:id/live', (req, res) => {
  const actor = requireActor(req)
  const s = schedules.get(req.params.id)
  if (!s) throw notFound('Schedule')
  authorizeSchedule(actor, 'schedule.setLive', s)
  const { currentRowId } = parse(liveRequestSchema, req.body)
  if (currentRowId && !s.rows.some((r) => r.id === currentRowId)) throw notFound('Row')
  if (currentRowId && dayPhase(s.day) !== 'today') throw new HttpError(400, 'A schedule can only be run on its own day')
  const now = new Date().toISOString()
  const live = currentRowId ? { currentRowId, setBy: actor.id, setAt: now } : undefined
  res.json(schedules.put({ ...s, live, updatedAt: now }))
})

/** Only complete schedules can be published: every cell must have someone assigned. */
schedulesRouter.post('/:id/publish', (req, res) => {
  const actor = requireActor(req)
  const s = schedules.get(req.params.id)
  if (!s) throw notFound('Schedule')
  authorizeSchedule(actor, 'schedule.publish', { eventId: s.eventId })
  const { complete, reason } = scheduleCompleteness(s)
  if (!complete) throw new HttpError(400, `This schedule is incomplete and can't be published yet: ${reason}`)
  const misfits = findMisfits(s, (id) => people.get(id)).length
  if (misfits) throw new HttpError(400, `This schedule can't be published yet: ${misfits} ${misfits === 1 ? 'person does' : 'people do'} not fit what their position asks for`)
  const now = new Date().toISOString()
  // The working copy becomes what students see, so the kept older version is no longer needed.
  res.json(schedules.put({ ...s, status: 'published', published: undefined, publishedBy: actor.id, publishedAt: now, updatedAt: now }))
})

/** Take a schedule away from students altogether (including any published version kept for them). */
schedulesRouter.post('/:id/unpublish', (req, res) => {
  const actor = requireActor(req)
  const s = schedules.get(req.params.id)
  if (!s) throw notFound('Schedule')
  authorizeSchedule(actor, 'schedule.publish', { eventId: s.eventId })
  res.json(schedules.put({ ...s, status: 'draft', published: undefined, publishedBy: undefined, publishedAt: undefined, updatedAt: new Date().toISOString() }))
})

/** Throw away the pending changes and go back to the version students see. */
schedulesRouter.post('/:id/discard', (req, res) => {
  const actor = requireActor(req)
  const s = schedules.get(req.params.id)
  if (!s) throw notFound('Schedule')
  authorizeSchedule(actor, 'schedule.edit', s)
  if (!hasPendingChanges(s) || !s.published) throw new HttpError(400, 'There are no pending changes to discard')
  const { published, ...rest } = s
  const restored: Schedule = { ...rest, ...published, status: 'published', updatedAt: new Date().toISOString() }
  const clash = daySlotConflict(restored, schedules.all())
  if (clash) throw new HttpError(409, `Its published version is on ${restored.day}, where there is now another ${SCHEDULE_KIND_LABEL[restored.kind].toLowerCase()}`)
  restored.live = s.live && restored.rows.some((r) => r.id === s.live!.currentRowId) ? s.live : undefined
  res.json(schedules.put(restored))
})

/** Set or clear one cell's absence in a list of rows. Untouched when the cell no longer holds that person. */
function withAbsence(rows: ScheduleRow[], rowId: string, colId: string, assigned: string, absence: Absence | null): ScheduleRow[] {
  return rows.map((r) => {
    if (r.id !== rowId || r.assignments[colId] !== assigned) return r
    const absences = { ...(r.absences ?? {}) }
    if (absence) absences[colId] = absence
    else delete absences[colId]
    const { absences: _old, ...rest } = r
    return Object.keys(absences).length ? { ...rest, absences } : rest
  })
}

/**
 * Mark (or clear) "failed to attend" for one cell, optionally naming who
 * covered. This is a record of what happened, not a change to the plan, so it
 * never alters the schedule's draft/published status. It is written to the
 * version students see as well, so a pending revision does not hide it.
 */
schedulesRouter.post('/:id/attendance', (req, res) => {
  const actor = requireActor(req)
  const s = schedules.get(req.params.id)
  if (!s) throw notFound('Schedule')
  authorizeSchedule(actor, 'schedule.markAttendance', s)
  if (dayPhase(s.day) === 'upcoming') throw new HttpError(400, 'That day has not started yet, so there is nothing to mark')
  const input = parse(attendanceRequestSchema, req.body)

  const row = s.rows.find((r) => r.id === input.rowId)
  if (!row) throw notFound('Row')
  const assigned = row.assignments[input.colId]
  if (!assigned) throw new HttpError(400, 'Nobody is assigned to that cell')

  let absence: Absence | null = null
  if (input.absent) {
    if (input.replacementId) {
      if (input.replacementId === assigned) throw new HttpError(400, 'The replacement must be someone else')
      requireActivePerson(input.replacementId, 'chosen as a replacement')
      // A replacement is whoever can cover: what the position asks for does not apply to them.
    }
    absence = { replacementId: input.replacementId ?? undefined, note: input.note || undefined, markedBy: actor.id, markedAt: new Date().toISOString() }
  }

  res.json(
    schedules.put({
      ...s,
      rows: withAbsence(s.rows, input.rowId, input.colId, assigned, absence),
      published: s.published ? { ...s.published, rows: withAbsence(s.published.rows, input.rowId, input.colId, assigned, absence) } : undefined,
      updatedAt: new Date().toISOString(),
    }),
  )
})

schedulesRouter.delete('/:id', (req, res) => {
  const actor = requireActor(req)
  const s = schedules.get(req.params.id)
  if (!s) throw notFound('Schedule')
  authorizeSchedule(actor, 'schedule.delete', { eventId: s.eventId })
  schedules.remove(req.params.id)
  res.status(204).end()
})
