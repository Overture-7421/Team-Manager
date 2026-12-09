import { z } from 'zod'
import { AREAS, PROGRAMS, ROLES } from './types'
import { SCHEDULE_KINDS, SCHEDULE_MODES, SCHEDULE_STATUSES } from './scheduling'

/** Validation schemas. The server validates every write with these. */

const id = z.uuid()
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
const isoDateTime = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Expected an ISO datetime')
const optionalText = z.string().trim().max(2000).optional()
const level = z.union([z.literal(1), z.literal(2), z.literal(3)])

export const personSchema = z
  .object({
    id,
    firstName: z.string().trim().min(1).max(80),
    lastName: z.string().trim().min(1).max(80),
    email: z.email().trim().toLowerCase(),
    role: z.enum(ROLES),
    programs: z.array(z.enum(PROGRAMS)).min(1),
    area: z.enum(AREAS).optional(),
    level: level.optional(),
    active: z.boolean(),
    createdAt: isoDateTime,
  })
  .refine((p) => p.role !== 'student' || p.area !== undefined, { message: 'Students need an area', path: ['area'] })

const programDatesSchema = z
  .object({ startDate: isoDate.optional(), endDate: isoDate.optional() })
  .refine((d) => !d.startDate || !d.endDate || d.endDate >= d.startDate, { message: 'End date is before start date', path: ['endDate'] })

export const seasonSchema = z.object({
  id,
  name: z.string().trim().min(1).max(120),
  programs: z
    .object({ FRC: programDatesSchema.optional(), FTC: programDatesSchema.optional(), FLL: programDatesSchema.optional() })
    .refine((p) => Object.values(p).some(Boolean), { message: 'Include at least one program' }),
  archived: z.boolean(),
  createdAt: isoDateTime,
})

const shortText = z.string().trim().max(200).optional()

/** Body of PUT /events/:id/days/:day. Send every field; empty or missing ones are cleared. */
export const dayInfoRequestSchema = z.object({
  shirt: shortText,
  arriveBy: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected a time like 07:30')
    .optional()
    .or(z.literal('')),
  meetAt: shortText,
  bring: shortText,
  notes: optionalText,
})
export type DayInfoRequest = z.infer<typeof dayInfoRequestSchema>

/** Body of PUT /events/:id/participants. An empty list removes the list (everyone is offered again). */
export const participantsRequestSchema = z.object({ participants: z.array(id).max(1000) })
export type ParticipantsRequest = z.infer<typeof participantsRequestSchema>

const dayInfoSchema = dayInfoRequestSchema.extend({ updatedBy: id, updatedAt: isoDateTime })

export const eventSchema = z
  .object({
    id,
    seasonId: id,
    name: z.string().trim().min(1).max(160),
    program: z.enum(PROGRAMS),
    startDate: isoDate,
    endDate: isoDate,
    location: optionalText,
    notes: optionalText,
    days: z.record(isoDate, dayInfoSchema).optional(),
    participants: z.array(id).max(1000).optional(),
    createdBy: id,
    createdAt: isoDateTime,
  })
  .refine((e) => e.endDate >= e.startDate, { message: 'End date is before start date', path: ['endDate'] })

export const scheduleColumnSchema = z.object({
  id,
  label: z.string().trim().min(1).max(60),
  requires: z.object({ areas: z.array(z.enum(AREAS)).min(1).max(AREAS.length).optional(), levels: z.array(level).min(1).max(3).optional() }).optional(),
})

export const absenceSchema = z.object({
  replacementId: id.optional(),
  note: z.string().trim().max(200).optional(),
  markedBy: id,
  markedAt: isoDateTime,
})

/** Body of POST /schedules/:id/attendance. */
export const attendanceRequestSchema = z.object({
  rowId: id,
  colId: id,
  /** true = failed to attend; false = clear the mark. */
  absent: z.boolean(),
  replacementId: id.nullish(),
  note: z.string().trim().max(200).nullish(),
})
export type AttendanceRequest = z.infer<typeof attendanceRequestSchema>

/** Body of POST /schedules/:id/live. null clears the "on now" marker. */
export const liveRequestSchema = z.object({ currentRowId: id.nullable() })
export type LiveRequest = z.infer<typeof liveRequestSchema>

/** Body of POST /event-live/:eventId. null clears the event's current match. */
export const eventLiveRequestSchema = z.object({ currentMatch: z.string().trim().min(1).max(20).nullable() })
export type EventLiveRequest = z.infer<typeof eventLiveRequestSchema>

export const scheduleRowSchema = z
  .object({
    id,
    label: z.string().trim().max(60).optional(),
    matchFrom: z.string().trim().max(20).optional(),
    matchTo: z.string().trim().max(20).optional(),
    start: isoDateTime.optional(),
    end: isoDateTime.optional(),
    assignments: z.record(z.string(), id),
    absences: z.record(z.string(), absenceSchema).optional(),
    notes: optionalText,
  })
  .refine((r) => !r.start || !r.end || Date.parse(r.end) > Date.parse(r.start), { message: 'End must be after start', path: ['end'] })

export const scheduleSchema = z
  .object({
    id,
    eventId: id,
    day: isoDate,
    kind: z.enum(SCHEDULE_KINDS),
    mode: z.enum(SCHEDULE_MODES),
    title: z.string().trim().max(120).optional(),
    status: z.enum(SCHEDULE_STATUSES),
    columns: z.array(scheduleColumnSchema).max(30),
    rows: z.array(scheduleRowSchema).max(300),
    live: z.object({ currentRowId: id, setBy: id, setAt: isoDateTime }).optional(),
    published: z
      .object({
        title: z.string().trim().max(120).optional(),
        day: isoDate,
        mode: z.enum(SCHEDULE_MODES),
        columns: z.array(scheduleColumnSchema).max(30),
        rows: z.array(scheduleRowSchema).max(300),
        publishedBy: id.optional(),
        publishedAt: isoDateTime.optional(),
      })
      .optional(),
    createdBy: id,
    createdAt: isoDateTime,
    updatedAt: isoDateTime,
    publishedBy: id.optional(),
    publishedAt: isoDateTime.optional(),
  })
  .superRefine((s, ctx) => {
    const columnIds = new Set(s.columns.map((c) => c.id))
    s.rows.forEach((r, i) => {
      if (s.mode === 'match' && !r.matchFrom && !r.label) ctx.addIssue({ code: 'custom', path: ['rows', i, 'matchFrom'], message: 'Match rows need a match' })
      if (s.mode === 'time' && (!r.start || !r.end)) ctx.addIssue({ code: 'custom', path: ['rows', i, 'start'], message: 'Time rows need start and end' })
      for (const colId of Object.keys(r.assignments)) {
        if (!columnIds.has(colId)) ctx.addIssue({ code: 'custom', path: ['rows', i, 'assignments'], message: 'Assignment to unknown column' })
      }
    })
  })
