import { useSearchParams } from 'react-router-dom'
import { visibleToStudents, type Schedule, type TeamEvent } from '@overture/shared'
import { useSeasons } from '@/core/store/SeasonStore'
import { useAuth } from '@/core/auth/AuthContext'
import { todayYmd } from '@/core/dates'
import { cn } from '@/components/ui'

/**
 * Plan vs Live, for one event.
 *
 *   Plan  build the event's schedules: rows, positions, who goes where, publish.
 *   Live  run today on one board: what is on now, what is next, who did not show.
 *
 * Live exists only on a day of the event: you cannot run a day that is not
 * today. Nobody has to choose up front either. An event opens in Live while it
 * is happening (a schedule for today is published) and in Plan otherwise. The
 * switch at the top of the page overrides that, and the override is kept in the URL
 * (?view=plan | ?view=live). Students never get Live.
 */
export type ScheduleView = 'plan' | 'live'

type EventDates = Pick<TeamEvent, 'startDate' | 'endDate'>

/** Is the event happening today? */
export function isEventDay(event: EventDates) {
  const today = todayYmd()
  return event.startDate <= today && today <= event.endDate
}

/** The view an event opens in when the URL does not say. */
export function defaultView(event: EventDates, schedules: Pick<Schedule, 'status' | 'day' | 'published'>[]): ScheduleView {
  const today = todayYmd()
  return isEventDay(event) && schedules.some((s) => visibleToStudents(s) && s.day === today) ? 'live' : 'plan'
}

export function useScheduleView(event?: EventDates, schedules: Pick<Schedule, 'status' | 'day' | 'published'>[] = []) {
  const [params, setParams] = useSearchParams()
  const { can } = useAuth()
  const { currentSeason } = useSeasons()
  /** Mentors and coaches, in a season that is not archived. */
  const canRunLive = can('schedule.setLive', { archived: Boolean(currentSeason?.archived) })
  /** ...and only on a day of the event. */
  const liveToday = canRunLive && Boolean(event) && isEventDay(event!)
  const asked = params.get('view')
  const view: ScheduleView = !liveToday ? 'plan' : asked === 'live' || asked === 'plan' ? asked : defaultView(event!, schedules)
  return {
    view,
    canRunLive,
    liveToday,
    setView: (v: ScheduleView) => setParams({ view: v }, { replace: true }),
  }
}

/** The Plan | Live switch. Show it only to people who can run the Live board (`canRunLive`). */
export function ViewSwitch({ view, liveToday, onChange, className }: { view: ScheduleView; liveToday: boolean; onChange: (v: ScheduleView) => void; className?: string }) {
  return (
    <div className={cn('inline-flex rounded-lg border border-border bg-surface p-0.5', className)} role="tablist" aria-label="Plan or Live">
      {(['plan', 'live'] as const).map((v) => {
        const off = v === 'live' && !liveToday
        return (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            disabled={off}
            title={off ? 'Live opens on the days of the event. Today is not one of them.' : undefined}
            onClick={() => onChange(v)}
            className={cn(
              'rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
              view === v ? 'bg-brand-600 text-white' : 'text-ink-muted hover:text-ink',
              off && 'cursor-not-allowed opacity-50 hover:text-ink-muted',
            )}
          >
            {v === 'plan' ? 'Plan' : 'Live'}
          </button>
        )
      })}
    </div>
  )
}
