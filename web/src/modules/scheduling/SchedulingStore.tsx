import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { liveRows, localYmd, type AttendanceRequest, type EventLive, type LiveRows, type Schedule } from '@overture/shared'
import { api, apiCollection, reportError } from '@/core/api/client'
import { toast } from '@/core/toast'
import { useCollection } from '@/core/store/useCollection'
import { ErrorScreen, LoadingScreen } from '@/components/ui'

/**
 * Every schedule the current user may see, attached to core events by eventId.
 * The server already filters drafts out for students, so no role checks here.
 */
interface SchedulingContextValue {
  schedulesFor: (eventId: string) => Schedule[]
  getSchedule: (id: string) => Schedule | undefined
  upsertSchedule: (s: Schedule) => Promise<Schedule | undefined>
  removeSchedule: (id: string) => Promise<boolean>
  publish: (id: string) => Promise<void>
  unpublish: (id: string) => Promise<void>
  /** Throw away pending changes and go back to the version students see. */
  discard: (id: string) => Promise<void>
  /** Record (or clear) a no-show for one cell. Does not change draft/published status. */
  markAttendance: (id: string, request: AttendanceRequest) => Promise<Schedule | undefined>
  /** Pick a shift by hand as on now (null goes back to automatic). Does not change draft/published status. */
  setLive: (id: string, currentRowId: string | null) => Promise<Schedule | undefined>
  /** The event's current match, which every match schedule of the event follows. */
  currentMatch: (eventId: string) => string | undefined
  setCurrentMatch: (eventId: string, match: string | null) => Promise<void>
  /** On now / up next for a schedule, from the event's match, the clock, or a shift picked by hand. */
  liveFor: (s: Schedule) => LiveRows
}

/** How often open pages re-fetch, so "On now" and no-shows reach students and pit displays. */
const REFRESH_MS = 20_000
/** How often "on now" is re-derived from the clock for time schedules. */
const CLOCK_MS = 15_000

const Ctx = createContext<SchedulingContextValue | null>(null)
const schedulesCollection = apiCollection<Schedule>('schedules')

export function SchedulingProvider({ children }: { children: ReactNode }) {
  const sc = useCollection(schedulesCollection)

  const [eventLive, setEventLive] = useState<EventLive[]>([])
  const loadEventLive = useCallback(async () => {
    try {
      setEventLive(await api<EventLive[]>('/event-live'))
    } catch {
      /* a failed refresh keeps the last known match; the schedules request reports real outages */
    }
  }, [])

  // Light polling while the tab is visible. Editors keep their own draft, so this never overwrites typing.
  const reload = sc.reload
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      void reload()
      void loadEventLive()
    }
    void loadEventLive()
    const timer = setInterval(tick, REFRESH_MS)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [reload, loadEventLive])

  // Time schedules follow the clock, so "now" has to tick.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), CLOCK_MS)
    return () => clearInterval(timer)
  }, [])

  const value = useMemo<SchedulingContextValue>(() => {
    const setStatus = async (id: string, action: 'publish' | 'unpublish' | 'discard') => {
      try {
        const updated = await api<Schedule>(`/schedules/${id}/${action}`, { method: 'POST' })
        sc.patchLocal((prev) => prev.map((s) => (s.id === id ? updated : s)))
        toast.success(
          action === 'publish'
            ? 'Schedule published. Students can see it now.'
            : action === 'discard'
              ? 'Changes discarded. The schedule is back to its published version.'
              : 'Schedule unpublished. Students can no longer see it.',
        )
      } catch (e) {
        reportError(e)
      }
    }
    const markAttendance = async (id: string, request: AttendanceRequest) => {
      try {
        const updated = await api<Schedule>(`/schedules/${id}/attendance`, { method: 'POST', json: request })
        sc.patchLocal((prev) => prev.map((s) => (s.id === id ? updated : s)))
        return updated
      } catch (e) {
        reportError(e)
        return undefined
      }
    }
    const setLive = async (id: string, currentRowId: string | null) => {
      try {
        const updated = await api<Schedule>(`/schedules/${id}/live`, { method: 'POST', json: { currentRowId } })
        sc.patchLocal((prev) => prev.map((s) => (s.id === id ? updated : s)))
        return updated
      } catch (e) {
        reportError(e)
        return undefined
      }
    }
    const matchOf = (eventId: string) => eventLive.find((e) => e.id === eventId)?.currentMatch
    const setCurrentMatch = async (eventId: string, match: string | null) => {
      try {
        const saved = await api<EventLive | null>(`/event-live/${eventId}`, { method: 'POST', json: { currentMatch: match } })
        setEventLive((prev) => [...prev.filter((e) => e.id !== eventId), ...(saved ? [saved] : [])])
        await sc.reload() // the server drops hand-picked shifts on this event's match schedules
      } catch (e) {
        reportError(e)
      }
    }
    return {
      setLive,
      currentMatch: matchOf,
      setCurrentMatch,
      liveFor: (s) => liveRows(s, { match: matchOf(s.eventId), now, today: localYmd(now) }),
      schedulesFor: (eventId) => sc.items.filter((s) => s.eventId === eventId),
      getSchedule: (id) => sc.items.find((s) => s.id === id),
      upsertSchedule: sc.upsert,
      removeSchedule: sc.remove,
      publish: (id) => setStatus(id, 'publish'),
      unpublish: (id) => setStatus(id, 'unpublish'),
      discard: (id) => setStatus(id, 'discard'),
      markAttendance,
    }
  }, [sc, eventLive, now])

  if (sc.status === 'loading') return <LoadingScreen label="Loading schedules…" />
  if (sc.status === 'error') return <ErrorScreen message={sc.error ?? 'Unknown error'} onRetry={() => void sc.reload()} />
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useScheduling() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useScheduling must be used inside <SchedulingProvider>')
  return ctx
}
