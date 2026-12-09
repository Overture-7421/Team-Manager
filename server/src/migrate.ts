import { cleanRequirement, type Area, type ExperienceLevel, type Person, type Schedule, type ScheduleColumn } from '@overture/shared'
import { events, people, schedules } from './stores.ts'

/**
 * Small data fixes for documents saved by older versions. Runs on every start
 * and only touches documents that need it.
 */
export function migrate() {
  // Schedules used to belong to the event as a whole; now each belongs to one day of it.
  for (const s of schedules.all() as (Omit<Schedule, 'day'> & { day?: string })[]) {
    if (s.day) continue
    const event = events.get(s.eventId)
    if (!event) continue
    // A by-time schedule already says which day it is on; anything else goes on the first day.
    const first = s.rows.find((r) => r.start)?.start
    const local = first ? toLocalYmd(new Date(first)) : undefined
    const day = local && local >= event.startDate && local <= event.endDate ? local : event.startDate
    schedules.put({ ...s, day })
  }

  // A position's requirement used to be one area and a minimum level; now it is a list of each.
  for (const s of schedules.all()) {
    if (![...s.columns, ...(s.published?.columns ?? [])].some(isOldRequirement)) continue
    schedules.put({ ...s, columns: s.columns.map(upgradeColumn), ...(s.published ? { published: { ...s.published, columns: s.published.columns.map(upgradeColumn) } } : {}) })
  }

  // Graduation year was replaced by experience level; the old field is dropped.
  for (const p of people.all() as (Person & { gradYear?: number })[]) {
    if (p.gradYear === undefined) continue
    const { gradYear: _old, ...rest } = p
    people.put(rest)
  }
}

type OldRequirement = { area?: Area; minLevel?: ExperienceLevel }
const isOldRequirement = (c: ScheduleColumn) => Boolean(c.requires && ('area' in c.requires || 'minLevel' in c.requires))
function upgradeColumn(c: ScheduleColumn): ScheduleColumn {
  if (!isOldRequirement(c)) return c
  const old = c.requires as OldRequirement
  const requires = cleanRequirement({
    areas: old.area ? [old.area] : undefined,
    levels: old.minLevel ? ([1, 2, 3] as ExperienceLevel[]).filter((l) => l >= old.minLevel!) : undefined,
  })
  return { id: c.id, label: c.label, ...(requires ? { requires } : {}) }
}

function toLocalYmd(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
