import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { DayInfoRequest, Program, TeamEvent } from '@overture/shared'
import { api, apiCollection, reportError } from '../api/client'
import { useCollection, type LoadStatus } from './useCollection'
import { useSeasons } from './SeasonStore'

/**
 * Core events for the current season. Any module can read them with
 * `useEvents()` and attach its own data by `eventId`. Reloads when the active
 * season changes.
 */
interface EventContextValue {
  events: TeamEvent[]
  status: LoadStatus
  error: string | null
  reload: () => Promise<void>
  getEvent: (id: string) => TeamEvent | undefined
  eventsFor: (program: Program) => TeamEvent[]
  upsertEvent: (e: TeamEvent) => Promise<TeamEvent | undefined>
  removeEvent: (id: string) => Promise<boolean>
  /** Set one day's logistics (shirt, meeting time...). Mentors can do this; the rest of an event is coach-only. */
  saveDayInfo: (eventId: string, day: string, info: DayInfoRequest) => Promise<TeamEvent | undefined>
  /** Set who is going to an event (an empty list means everyone is offered again). Mentors can do this too. */
  saveParticipants: (eventId: string, participants: string[]) => Promise<TeamEvent | undefined>
}

const EventContext = createContext<EventContextValue | null>(null)

export function EventProvider({ children }: { children: ReactNode }) {
  const { currentSeason } = useSeasons()
  const seasonId = currentSeason?.id
  const collection = useMemo(() => apiCollection<TeamEvent>('events', { seasonId }), [seasonId])
  const { items, status, error, reload, upsert, remove, patchLocal } = useCollection(collection)

  const value = useMemo<EventContextValue>(() => {
    const sorted = [...items].sort((a, b) => a.startDate.localeCompare(b.startDate))
    return {
      events: sorted,
      status,
      error,
      reload,
      getEvent: (id) => items.find((e) => e.id === id),
      eventsFor: (program) => sorted.filter((e) => e.program === program),
      upsertEvent: upsert,
      removeEvent: remove,
      saveParticipants: async (eventId, participants) => {
        try {
          const saved = await api<TeamEvent>(`/events/${eventId}/participants`, { method: 'PUT', json: { participants } })
          patchLocal((prev) => prev.map((e) => (e.id === saved.id ? saved : e)))
          return saved
        } catch (e) {
          reportError(e)
          return undefined
        }
      },
      saveDayInfo: async (eventId, day, info) => {
        try {
          const saved = await api<TeamEvent>(`/events/${eventId}/days/${day}`, { method: 'PUT', json: info })
          patchLocal((prev) => prev.map((e) => (e.id === saved.id ? saved : e)))
          return saved
        } catch (e) {
          reportError(e)
          return undefined
        }
      },
    }
  }, [items, status, error, reload, upsert, remove, patchLocal])

  return <EventContext.Provider value={value}>{children}</EventContext.Provider>
}

export function useEvents() {
  const ctx = useContext(EventContext)
  if (!ctx) throw new Error('useEvents must be used inside <EventProvider>')
  return ctx
}
