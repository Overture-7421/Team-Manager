import { daySlotConflict, type Schedule, type ScheduleKind, type TeamEvent } from '@overture/shared'
import { daysBetween, todayYmd } from '@/core/dates'

/**
 * Every schedule belongs to one day of its event. These helpers answer the
 * day questions the pages share.
 */

/** The event's days, in order (YYYY-MM-DD). */
export function eventDays(event: Pick<TeamEvent, 'startDate' | 'endDate'>): string[] {
  return daysBetween(event.startDate, event.endDate)
}

/** The day to start on: today while the event is happening, otherwise its first day. */
export function startingDay(event: Pick<TeamEvent, 'startDate' | 'endDate'>): string {
  const today = todayYmd()
  return event.startDate <= today && today <= event.endDate ? today : event.startDate
}

/** Is this kind's slot on that day already taken by another schedule? (Pit and scouting: one per day.) */
export function slotTaken(schedules: Schedule[], eventId: string, day: string, kind: ScheduleKind, exceptId = ''): boolean {
  return Boolean(daySlotConflict({ id: exceptId, eventId, day, kind }, schedules))
}
