import { useCallback } from 'react'
import type { TeamEvent } from '@overture/shared'
import { todayYmd } from './dates'
import { useEvents } from './store/EventStore'

/**
 * Which event a module opens on.
 *
 * A module never starts with a page whose only job is to pick an event. It
 * opens on the right one by itself, and the person changes it from the
 * switcher in the page title:
 *
 *   1. an event happening today
 *   2. otherwise the event this person last looked at in this module
 *   3. otherwise the next one coming up
 *   4. otherwise the most recent one
 *
 * The choice is remembered per module, on this device. Modules do not share
 * it: looking at next month's meet in Schedule does not move Game Day.
 */
export function landingEvent(events: TeamEvent[], remembered?: string, today: string = todayYmd()): TeamEvent | undefined {
  const sorted = [...events].sort((a, b) => a.startDate.localeCompare(b.startDate))
  return (
    sorted.find((e) => e.startDate <= today && today <= e.endDate) ??
    sorted.find((e) => e.id === remembered) ??
    sorted.find((e) => e.startDate > today) ??
    sorted[sorted.length - 1]
  )
}

const key = (moduleId: string) => `overture.tm.event.${moduleId}`

export function useModuleEvent(moduleId: string) {
  const { events } = useEvents()
  let remembered: string | undefined
  try {
    remembered = localStorage.getItem(key(moduleId)) ?? undefined
  } catch {
    /* storage blocked: the defaults still work */
  }
  const remember = useCallback(
    (eventId: string) => {
      try {
        localStorage.setItem(key(moduleId), eventId)
      } catch {
        /* storage blocked */
      }
    },
    [moduleId],
  )
  return { landing: landingEvent(events, remembered), remember }
}
