import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { SCHEDULE_KIND_LABEL, bookedInRow, dayPhase, fullName, hasPendingChanges, nextMatch, type Person, type Schedule, type ScheduleRow, type ShiftState, type TeamEvent } from '@overture/shared'
import { useAuth } from '@/core/auth/AuthContext'
import { usePeople } from '@/core/store/PeopleStore'
import { useSeasons } from '@/core/store/SeasonStore'
import { Badge, Button, Card, EmptyState, Input, cn } from '@/components/ui'
import { useScheduling } from './SchedulingStore'
import { describeRow } from './ScheduleGrid'
import { StatusBadge } from './StatusBadge'
import { formatShortDay, todayYmd } from '@/core/dates'

/**
 * The day-of board for one event, for mentors and coaches: the schedules of ONE
 * day, today, side by side, each showing what is on now and what is up next.
 * A day cannot be run before or after it happens, so there is no day to pick.
 *
 *   - Match schedules follow the event's current match, set once at the top.
 *   - Time schedules follow the clock.
 *   - A shift can still be picked by hand on one schedule ("Mark on now").
 *   - No-shows and replacements are recorded here, and only here.
 *
 * Everything acts through its own endpoints, so nothing done here changes the
 * plan or a schedule's draft/published status.
 */
export function LiveBoard({ event, schedules }: { event: TeamEvent; schedules: Schedule[] }) {
  const { can } = useAuth()
  // Live is about today and nothing else: a day cannot be run before or after it happens.
  const day = todayYmd()
  const ofDay = schedules.filter((s) => s.day === day)
  const hasMatchSchedules = ofDay.some((s) => s.mode === 'match')

  return (
    <>
      <p className="mb-3 text-sm font-medium" data-board-day={day}>
        Today · {formatShortDay(day)}
      </p>
      {hasMatchSchedules && <MatchControl event={event} schedules={ofDay} canSet={can('schedule.setLive')} />}
      {ofDay.length === 0 ? (
        <EmptyState title="Nothing scheduled for today" description="No schedule of this event is on today. Schedules for other days are in Plan." />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {ofDay.map((s) => (
            <SchedulePanel key={s.id} schedule={s} />
          ))}
        </div>
      )}
    </>
  )
}

/** The one input that drives every match schedule of the event. */
function MatchControl({ event, schedules, canSet }: { event: TeamEvent; schedules: Schedule[]; canSet: boolean }) {
  const { currentMatch, setCurrentMatch } = useScheduling()
  const match = currentMatch(event.id)
  const [typed, setTyped] = useState('')
  const first = schedules.find((s) => s.mode === 'match' && s.rows[0]?.matchFrom)?.rows[0].matchFrom
  const following = match ? nextMatch(match) : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = typed.trim()
    if (!value) return
    void setCurrentMatch(event.id, value)
    setTyped('')
  }

  return (
    <Card className="mb-4" data-match-control>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
        <div>
          <p className={cn('text-xs font-semibold uppercase tracking-wide', match ? 'text-success-ink' : 'text-ink-muted')}>Current match</p>
          <p className="text-3xl font-semibold" data-current-match>
            {match ?? 'Not set'}
          </p>
        </div>
        {canSet && (
          <div className="flex flex-wrap items-center gap-2">
            {following && <Button onClick={() => void setCurrentMatch(event.id, following)}>Next match: {following} →</Button>}
            {!match && first && <Button onClick={() => void setCurrentMatch(event.id, first)}>Start at {first}</Button>}
            <form onSubmit={submit} className="flex items-center gap-2">
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={match ? 'Jump to…' : 'e.g. Q1'} aria-label="Set current match" className="!w-28" />
              <Button type="submit" variant="secondary" disabled={!typed.trim()}>
                Set
              </Button>
            </form>
            {match && (
              <Button variant="ghost" onClick={() => void setCurrentMatch(event.id, null)}>
                Clear
              </Button>
            )}
          </div>
        )}
        <p className="basis-full text-xs text-ink-muted">Today's schedules organised by match follow this. Schedules organised by time follow the clock.</p>
      </div>
    </Card>
  )
}

function SchedulePanel({ schedule }: { schedule: Schedule }) {
  const { liveFor, setLive } = useScheduling()
  const { can } = useAuth()
  const canSetLive = can('schedule.setLive')
  const { current, next, source, stateOf } = liveFor(schedule)
  const title = schedule.title || SCHEDULE_KIND_LABEL[schedule.kind]
  const others = schedule.rows.filter((r) => r.id !== current?.id && r.id !== next?.id)
  const noShows = schedule.rows.reduce((n, r) => n + Object.keys(r.absences ?? {}).length, 0)

  const idle =
    schedule.mode === 'match'
      ? source === 'match'
        ? 'No shift covers the current match.'
        : 'Waiting for the current match.'
      : 'No shift at this time.'

  return (
    <Card data-schedule={title}>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
        <h3 className="text-base font-semibold">
          <Link to={`/schedule/${schedule.eventId}/${schedule.id}`} className="hover:underline" title="Open this schedule's sheet">
            {title}
          </Link>
        </h3>
        <StatusBadge schedule={schedule} quietWhenPublished />
        {noShows > 0 && (
          <Badge tone="warning">
            {noShows} no-show{noShows === 1 ? '' : 's'}
          </Badge>
        )}
        <span className="ml-auto text-xs text-ink-muted">{source === 'manual' ? 'Picked by hand' : schedule.mode === 'match' ? 'Follows the current match' : 'Follows the clock'}</span>
        {source === 'manual' && canSetLive && (
          <Button variant="secondary" size="sm" onClick={() => void setLive(schedule.id, null)}>
            Back to automatic
          </Button>
        )}
      </div>
      {schedule.status === 'draft' && (
        <p className="border-b border-warning-border bg-warning-soft px-4 py-2 text-xs text-warning-ink">
          {hasPendingChanges(schedule)
            ? 'Changes waiting for a coach: this is the edited version. Students still see the last published one.'
            : "Draft: students can't see this schedule or anything marked on it until a coach publishes it."}
        </p>
      )}

      {schedule.rows.length === 0 ? (
        <p className="px-4 py-6 text-sm text-ink-muted">No shifts yet. Add rows in Plan.</p>
      ) : (
        <>
          {current ? <Shift schedule={schedule} row={current} state="now" /> : <p className="border-b border-border px-4 py-3 text-sm text-ink-muted">Nothing on now. {idle}</p>}
          {next && <Shift schedule={schedule} row={next} state="next" compact />}
          {current && !next && <p className="border-b border-border px-4 py-2 text-xs text-ink-muted">This is the last shift.</p>}
          {others.length > 0 && (
            <details className="group">
              <summary className="cursor-pointer px-4 py-2 text-sm font-medium text-ink-muted hover:text-ink">
                Other shifts ({others.length})
              </summary>
              {others.map((row) => (
                <Shift key={row.id} schedule={schedule} row={row} state={stateOf(row.id)} />
              ))}
            </details>
          )}
        </>
      )}
    </Card>
  )
}

/**
 * One shift: who is on each position, with the no-show controls.
 * `record` is for a day that is over: no "on now", just correcting who attended.
 * `compact` shows the shift as one line of names that opens on click: used for
 * "up next", where you mostly need to know who is coming, not to mark anything.
 */
function Shift({ schedule, row, state, record, compact }: { schedule: Schedule; row: ScheduleRow; state: ShiftState; record?: boolean; compact?: boolean }) {
  const { markAttendance, setLive } = useScheduling()
  const { people } = usePeople()
  const { can } = useAuth()
  const { currentSeason } = useSeasons()
  const target = { dayDone: dayPhase(schedule.day) === 'done', archived: Boolean(currentSeason?.archived) }
  const canSetLive = !record && can('schedule.setLive', target)
  const canMark = can('schedule.markAttendance', target)
  const personById = new Map(people.map((p) => [p.id, p]))
  const label = describeRow(schedule.mode, row)

  const active = people.filter((p) => p.active).sort((a, b) => a.lastName.localeCompare(b.lastName))
  const students = active.filter((p) => p.role === 'student')
  const staff = active.filter((p) => p.role !== 'student')

  const pickButton = canSetLive && state !== 'now' && (
    <Button variant="ghost" size="sm" className="ml-auto" onClick={() => void setLive(schedule.id, row.id)} title="Pick this shift by hand, for this schedule only">
      Mark on now
    </Button>
  )

  const positions = (
      <ul className="divide-y divide-border">
        {schedule.columns.map((col) => {
          const assigned = row.assignments[col.id]
          const absence = assigned ? row.absences?.[col.id] : undefined
          const name = nameOf(personById.get(assigned))
          const send = (absent: boolean, replacementId?: string | null) => void markAttendance(schedule.id, { rowId: row.id, colId: col.id, absent, replacementId })
          return (
            <li key={col.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-1.5 text-sm">
              <span className="w-24 shrink-0 text-xs font-medium uppercase tracking-wide text-ink-muted">{col.label}</span>
              {!assigned ? (
                <span className="text-ink-muted">— nobody assigned</span>
              ) : (
                <>
                  <span className={cn('font-medium', absence && 'text-warning-ink line-through')}>{name}</span>
                  {absence && <Badge tone="warning">No-show</Badge>}
                  {absence && !canMark && <span className="text-ink-muted">↳ {absence.replacementId ? nameOf(personById.get(absence.replacementId)) : 'No replacement'}</span>}
                  {canMark &&
                    (absence ? (
                      <span className="ml-auto flex items-center gap-2">
                        <select
                          value={absence.replacementId ?? ''}
                          onChange={(e) => send(true, e.target.value || null)}
                          aria-label={`Replacement for ${name}, ${label}`}
                          className="h-8 max-w-40 rounded-lg border border-border bg-surface px-2 text-sm text-ink focus:border-brand-500 focus:outline-none"
                        >
                          <option value="">No replacement</option>
                          <optgroup label="Students">
                            {students.filter((p) => p.id !== assigned).map((p) => (
                              <option key={p.id} value={p.id}>
                                {fullName(p)}
                              </option>
                            ))}
                          </optgroup>
                          {staff.length > 0 && (
                            <optgroup label="Mentors & coaches">
                              {staff.filter((p) => p.id !== assigned).map((p) => (
                                <option key={p.id} value={p.id}>
                                  {fullName(p)}
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                        <Button variant="ghost" size="sm" onClick={() => send(false)} aria-label={`Undo no-show for ${name}, ${label}`}>
                          Undo
                        </Button>
                      </span>
                    ) : (
                      <Button variant="ghost" size="sm" className="ml-auto" onClick={() => send(true)} aria-label={`Mark ${name} as no-show, ${label}`}>
                        No-show
                      </Button>
                    ))}
                </>
              )}
            </li>
          )
        })}
      </ul>
  )

  if (compact) {
    const names = bookedInRow(row).map((id) => nameOf(personById.get(id)))
    return (
      <details data-shift={label} data-state={state} className="border-b border-border last:border-b-0">
        <summary className="cursor-pointer bg-info-soft px-4 py-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-info-ink">Up next</span> <span className="text-xl font-semibold">{label}</span>
          {row.label && <span className="ml-2 text-sm text-ink-muted">{row.label}</span>}
          <span className="mt-0.5 block text-sm text-ink-muted">{names.length ? names.join(', ') : 'Nobody assigned'}</span>
        </summary>
        {pickButton && <div className="flex border-b border-border px-4 py-1">{pickButton}</div>}
        {positions}
      </details>
    )
  }

  return (
    <section data-shift={label} data-state={state} className={cn('border-b border-border last:border-b-0', state === 'done' && !record && 'opacity-60')}>
      <div className={cn('flex flex-wrap items-center gap-2 px-4 py-2', state === 'now' && 'bg-success-soft', state === 'next' && 'bg-info-soft')}>
        {state === 'now' && <span className="text-xs font-semibold uppercase tracking-wide text-success-ink">● On now</span>}
        {state === 'next' && <span className="text-xs font-semibold uppercase tracking-wide text-info-ink">Up next</span>}
        <h4 className={cn('font-semibold', state === 'now' || state === 'next' ? 'text-xl' : 'text-sm')}>{label}</h4>
        {row.label && <span className="text-sm text-ink-muted">{row.label}</span>}
        {state === 'done' && !record && <Badge>Done</Badge>}
        {pickButton}
      </div>
      {positions}
    </section>
  )
}

function nameOf(p: Person | undefined) {
  return p ? fullName(p) : 'Unknown'
}

/**
 * Attendance for a day that is over, for whoever may still correct it (a coach).
 * The Live board only shows today, so this is where yesterday's no-shows are fixed.
 */
export function AttendanceRecord({ schedule }: { schedule: Schedule }) {
  const noShows = schedule.rows.reduce((n, r) => n + Object.keys(r.absences ?? {}).length, 0)
  return (
    <Card className="mt-6" data-attendance-record>
      <details>
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">
          Attendance for this day · {noShows} no-show{noShows === 1 ? '' : 's'}
          <span className="ml-2 font-normal text-ink-muted">Correct who attended. This does not change the plan.</span>
        </summary>
        {schedule.rows.map((row) => (
          <Shift key={row.id} schedule={schedule} row={row} state="done" record />
        ))}
      </details>
    </Card>
  )
}
