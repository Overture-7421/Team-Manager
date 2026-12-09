import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { SCHEDULE_KIND_LABEL, defaultColumnLabels, type Schedule } from '@overture/shared'
import { newId } from '@/core/ids'
import { formatShortDay, todayYmd } from '@/core/dates'
import { useAuth } from '@/core/auth/AuthContext'
import { useEvents } from '@/core/store/EventStore'
import { useSeasons } from '@/core/store/SeasonStore'
import { useModuleEvent } from '@/core/moduleEvent'
import { EventSwitcher } from '@/features/events/EventSwitcher'
import { Button, EmptyState, PageBar, PlusIcon, ProgramBadge, ScopeButtons, Tabs } from '@/components/ui'
import { useScheduling } from './SchedulingStore'
import { ViewSwitch, useScheduleView } from './view'
import { LiveBoard } from './LiveBoard'
import { ScheduleEditor } from './ScheduleEditor'
import { AttendanceHistory } from './AttendanceHistory'
import { NewScheduleForm } from './NewScheduleForm'
import { StatusBadge } from './StatusBadge'
import { eventDays, startingDay } from './days'

const HISTORY = 'history'

/** `/schedule`: straight to the event the module opens on. There is no page for choosing one. */
export function ScheduleLanding({ tab }: { tab?: string }) {
  const { landing } = useModuleEvent('scheduling')
  const { can } = useAuth()
  if (!landing) {
    return (
      <>
        <PageBar title="Schedule" />
        <EmptyState
          title="No events this season"
          description={can('event.manage') ? 'Create an event on the Events page, then build its schedules here.' : 'Schedules appear here once a coach adds an event.'}
          action={
            can('event.manage') ? (
              <Link to="/events">
                <Button>Go to Events</Button>
              </Link>
            ) : undefined
          }
        />
      </>
    )
  }
  return <Navigate to={`/schedule/${landing.id}${tab ? `/${tab}` : ''}`} replace />
}

/**
 * The Schedule module is one page, in the app's page shape:
 *
 *   title    the event (click to switch) · its days · Plan | Live
 *   tabs     that day's schedules, side by side
 *   content  the sheet itself, already open (or the Live board)
 *
 * URLs:  /schedule/:eventId                 the day's first schedule (?day=, ?view=plan|live)
 *        /schedule/:eventId/:scheduleId     one schedule's sheet
 *        /schedule/:eventId/history         the season's no-show history (opened from a sheet's More menu)
 */
export function SchedulePage() {
  const { eventId = '', scheduleId } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { getEvent } = useEvents()
  const { schedulesFor, upsertSchedule } = useScheduling()
  const { user, can } = useAuth()
  const { currentSeason } = useSeasons()
  const { remember } = useModuleEvent('scheduling')
  const [creating, setCreating] = useState(false)

  const event = getEvent(eventId)
  const schedules = event ? schedulesFor(event.id) : []
  const { view, canRunLive, liveToday } = useScheduleView(event, schedules)

  useEffect(() => {
    if (event) remember(event.id)
  }, [event, remember])

  if (!event) {
    return (
      <EmptyState
        title="Event not found"
        description="It may belong to another season."
        action={
          <Link to="/schedule">
            <Button variant="secondary">Back to Schedule</Button>
          </Link>
        }
      />
    )
  }

  const archived = Boolean(currentSeason?.archived)
  const today = todayYmd()
  const days = eventDays(event)
  const base = `/schedule/${event.id}`

  const onHistory = scheduleId === HISTORY && can('schedule.viewDrafts')
  const selected = scheduleId && !onHistory ? schedules.find((s) => s.id === scheduleId) : undefined
  const missing = Boolean(scheduleId) && !onHistory && !selected
  // Live is the event's board for today; it replaces the sheet, so it only applies when no sheet is named.
  const live = !scheduleId && view === 'live'
  const asked = params.get('day')
  const day = live ? today : (selected?.day ?? (asked && days.includes(asked) ? asked : startingDay(event)))
  const ofDay = schedules.filter((s) => s.day === day)
  const shown = selected ?? (!onHistory && !live && !missing ? ofDay[0] : undefined)
  const canCreate = can('schedule.create', { archived, dayDone: event.endDate < today })

  const toDay = (d: string) => navigate(`${base}?view=plan&day=${d}`)

  return (
    <>
      <PageBar
        className="print:hidden"
        title={<EventSwitcher event={event} onPick={(id) => navigate(`/schedule/${id}`)} />}
        scope={
          <>
            <ProgramBadge program={event.program} />
            {days.length > 1 ? (
              <ScopeButtons label="Day" value={day} onChange={toDay} choices={days.map((d) => ({ id: d, label: `${formatShortDay(d)}${d === today ? ' · today' : ''}` }))} />
            ) : (
              <span className="text-sm text-ink-muted" data-day={day}>
                {formatShortDay(day)}
                {day === today ? ' · today' : ''}
              </span>
            )}
          </>
        }
        actions={
          canRunLive && <ViewSwitch view={live ? 'live' : 'plan'} liveToday={liveToday} onChange={(v) => navigate(v === 'live' ? `${base}?view=live` : `${base}?view=plan&day=${day}`)} />
        }
      />

      <Tabs
        className="print:hidden"
        label="Schedules"
        value={onHistory ? undefined : shown?.id}
        onChange={(id) => navigate(`${base}/${id}`)}
        tabs={ofDay.map((s) => ({
          id: s.id,
          label: s.title || SCHEDULE_KIND_LABEL[s.kind],
          // Students only ever receive published schedules, so the status would be noise for them.
          badge: can('schedule.viewDrafts') ? <StatusBadge schedule={s} /> : undefined,
        }))}
        trailing={
          <>
            {canCreate && !live && (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex h-11 items-center gap-1 px-3 text-sm font-medium text-ink-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <PlusIcon className="h-4 w-4" /> New schedule
              </button>
            )}
          </>
        }
      />

      {archived && (
        <p className="mb-4 rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-ink-muted">
          This season is archived, so its schedules are read-only. A coach can un-archive it on the Seasons page.
        </p>
      )}

      {live ? (
        <LiveBoard event={event} schedules={schedules} />
      ) : onHistory ? (
        <AttendanceHistory />
      ) : missing ? (
        <EmptyState title="Schedule not available" description="It may not be published yet, or it was removed." />
      ) : shown ? (
        // Keyed so the editor's local draft resets when switching schedules.
        <ScheduleEditor key={shown.id} event={event} schedule={shown} />
      ) : (
        <EmptyState
          title={`No schedules for ${formatShortDay(day)}`}
          description={
            can('schedule.create')
              ? 'Add a pit, scouting or general schedule for this day, drag people into the grid, then a coach publishes it once it is complete.'
              : 'Schedules show up here once a coach publishes them.'
          }
          action={canCreate ? <Button onClick={() => setCreating(true)}>New schedule</Button> : undefined}
        />
      )}

      {creating && user && (
        <NewScheduleForm
          event={event}
          schedules={schedules}
          day={day}
          onClose={() => setCreating(false)}
          onCreate={async (onDay, kind, mode, title) => {
            const now = new Date().toISOString()
            const s: Schedule = {
              id: newId(),
              eventId: event.id,
              day: onDay,
              kind,
              mode,
              title: title || undefined,
              status: 'draft',
              columns: defaultColumnLabels(kind).map((label) => ({ id: newId(), label })),
              rows: [],
              createdBy: user.id,
              createdAt: now,
              updatedAt: now,
            }
            const saved = await upsertSchedule(s)
            if (saved) navigate(`${base}/${saved.id}`)
          }}
        />
      )}
    </>
  )
}
