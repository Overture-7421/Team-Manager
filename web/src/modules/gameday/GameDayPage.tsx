import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  DAY_INFO_LABEL,
  SCHEDULE_KIND_LABEL,
  dayPhase,
  hasDayInfo,
  type DayInfo,
  type DayInfoRequest,
  type LiveRows,
  type Schedule,
  type ShiftState,
  type TeamEvent,
} from '@overture/shared'
import { useAuth } from '@/core/auth/AuthContext'
import { useSeasons } from '@/core/store/SeasonStore'
import { useEvents } from '@/core/store/EventStore'
import { formatDateRange, formatShortDay, todayYmd } from '@/core/dates'
import { useModuleEvent } from '@/core/moduleEvent'
import { EventSwitcher } from '@/features/events/EventSwitcher'
import { Badge, Button, Card, Checkbox, EmptyState, Field, Input, Modal, PageBar, ProgramBadge, ScopeButtons, Textarea, cn } from '@/components/ui'
import { useScheduling } from '../scheduling/SchedulingStore'
import { describeRow } from '../scheduling/ScheduleGrid'
import { StatusBadge } from '../scheduling/StatusBadge'
import { eventDays, startingDay } from '../scheduling/days'

/** `/game-day`: straight to the event the module opens on. There is no page for choosing one. */
export function GameDayLanding() {
  const { landing } = useModuleEvent('gameday')
  if (!landing) {
    return (
      <>
        <PageBar title="Game Day" />
        <EmptyState title="No events this season" description="Game Day shows what to wear, when to be there and who is on when, once a coach adds an event." />
      </>
    )
  }
  return <Navigate to={`/game-day/${landing.id}`} replace />
}

/**
 * One event, one day at a time, as ONE column in the order people need it:
 *
 *   1. am I on now, and when am I next   (the only part that changes during the day)
 *   2. the day's info                     (shirt, be there by, meet at, bring)
 *   3. my shifts today
 *   4. who is on, schedule by schedule   (mentors and coaches only)
 *
 * One column reads the same on a phone and a computer and copes with any
 * amount of content. Read-only for everyone, except that mentors and coaches
 * can edit the day's information.
 */
export function GameDayPage() {
  const { eventId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { getEvent } = useEvents()
  const { remember } = useModuleEvent('gameday')
  const { schedulesFor, liveFor } = useScheduling()
  const { user, can } = useAuth()
  const { currentSeason } = useSeasons()
  const [editing, setEditing] = useState(false)

  const event = getEvent(eventId)
  useEffect(() => {
    if (event) remember(event.id)
  }, [event, remember])

  if (!event) {
    return (
      <EmptyState
        title="Event not found"
        description="It may belong to another season."
        action={
          <Link to="/game-day">
            <Button variant="secondary">Back to Game Day</Button>
          </Link>
        }
      />
    )
  }

  const days = eventDays(event)
  const today = todayYmd()
  const asked = params.get('day')
  const day = asked && days.includes(asked) ? asked : startingDay(event)
  const info = event.days?.[day]
  const schedules = schedulesFor(event.id).filter((s) => s.day === day)
  const archived = Boolean(currentSeason?.archived)
  const canEditDay = (d: string) => can('event.editDayInfo', { archived, dayDone: dayPhase(d) === 'done' })
  const mine = user ? myShifts(schedules, user.id, liveFor) : []

  return (
    <>
      <PageBar
        title={<EventSwitcher event={event} onPick={(id) => navigate(`/game-day/${id}`)} />}
        scope={
          <>
            <ProgramBadge program={event.program} />
            {days.length > 1 ? (
              <ScopeButtons label="Day" value={day} onChange={(d) => setParams({ day: d }, { replace: true })} choices={days.map((d) => ({ id: d, label: `${formatShortDay(d)}${d === today ? ' · today' : ''}` }))} />
            ) : null}
            <span className="text-sm text-ink-muted">
              {days.length > 1 ? '' : `${formatDateRange(event.startDate, event.endDate)}${event.location ? ' · ' : ''}`}
              {event.location ?? ''}
            </span>
          </>
        }
      />

      <div className="flex max-w-4xl flex-col gap-4">
        <NowNext mine={mine} />

        <DayInfoCard day={day} isToday={day === today} info={info} onEdit={canEditDay(day) ? () => setEditing(true) : undefined} />

        {event.notes && (
          <p className="whitespace-pre-line text-sm" data-event-notes>
            <span className="mr-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">About this event</span>
            {event.notes}
          </p>
        )}

        {/* Students always get their list, even when empty; adults only when they are actually on a schedule. */}
        {(mine.length > 0 || user?.role === 'student') && <MyDay mine={mine} />}

        {can('schedule.viewDrafts') ? (
          <WhoIsOn event={event} schedules={schedules} />
        ) : (
          schedules.length > 0 && (
            <Link to={`/schedule/${event.id}?view=plan&day=${day}`} className="w-fit text-sm font-medium text-brand-ink underline underline-offset-2" data-full-schedules>
              See the full schedules for this day
            </Link>
          )
        )}
      </div>

      {editing && <DayInfoForm event={event} day={day} others={days.filter((d) => d !== day && canEditDay(d))} onClose={() => setEditing(false)} />}
    </>
  )
}

/* ---------- the day's logistics ---------- */

function DayInfoCard({ day, isToday, info, onEdit }: { day: string; isToday: boolean; info: DayInfo | undefined; onEdit?: () => void }) {
  const tiles: [string, string | undefined][] = [
    [DAY_INFO_LABEL.shirt, info?.shirt],
    [DAY_INFO_LABEL.arriveBy, info?.arriveBy ? formatClock(info.arriveBy) : undefined],
    [DAY_INFO_LABEL.meetAt, info?.meetAt],
    [DAY_INFO_LABEL.bring, info?.bring],
  ]
  const filled = tiles.filter(([, value]) => value)
  return (
    <section data-day-info={day}>
      <div className="mb-2 flex items-center gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-muted">{formatShortDay(day)}</h2>
        {isToday && <Badge tone="success">Today</Badge>}
        {onEdit && (
          <Button variant="ghost" size="sm" className="ml-auto" onClick={onEdit}>
            {hasDayInfo(info) ? 'Edit day info' : 'Add day info'}
          </Button>
        )}
      </div>
      {!hasDayInfo(info) ? (
        <p className="rounded-card border border-dashed border-border bg-surface px-4 py-5 text-sm text-ink-muted">Nothing has been posted for this day yet.</p>
      ) : (
        <>
          {filled.length > 0 && (
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {filled.map(([label, value]) => (
                <div key={label} className="rounded-card border border-border bg-surface px-4 py-3">
                  <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</dt>
                  <dd className="mt-1 text-base font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {info?.notes && <p className="mt-3 whitespace-pre-line text-sm">{info.notes}</p>}
        </>
      )}
    </section>
  )
}

/** "07:30" -> "7:30 AM" in the reader's locale. */
function formatClock(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

function DayInfoForm({ event, day, others, onClose }: { event: TeamEvent; day: string; others: string[]; onClose: () => void }) {
  const { events, saveDayInfo } = useEvents()
  const current = event.days?.[day]
  const [form, setForm] = useState<DayInfoRequest>({
    shirt: current?.shirt ?? '',
    arriveBy: current?.arriveBy ?? '',
    meetAt: current?.meetAt ?? '',
    bring: current?.bring ?? '',
    notes: current?.notes ?? '',
  })
  const [copy, setCopy] = useState(false)
  const [saving, setSaving] = useState(false)
  const set = (key: keyof DayInfoRequest) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))

  // Shirts used before, so the same shirt is spelled the same way every time.
  const shirts = [...new Set(events.flatMap((e) => Object.values(e.days ?? {}).map((d) => d.shirt?.trim() ?? '')).filter(Boolean))].sort()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    let ok = true
    for (const d of copy ? [day, ...others] : [day]) ok = Boolean(await saveDayInfo(event.id, d, form)) && ok
    setSaving(false)
    if (ok) onClose()
  }

  return (
    <Modal
      open
      title={`Day info · ${formatShortDay(day)}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="day-info-form" disabled={saving}>
            Save
          </Button>
        </>
      }
    >
      <form id="day-info-form" onSubmit={submit} className="grid gap-4">
        <p className="text-xs text-ink-muted">Everyone, students included, sees this as soon as you save. Leave a field empty to hide it.</p>
        <Field label={DAY_INFO_LABEL.shirt} hint="Start typing to reuse a shirt named before.">
          <Input value={form.shirt ?? ''} onChange={set('shirt')} list="shirt-suggestions" maxLength={200} autoFocus />
        </Field>
        <datalist id="shirt-suggestions">
          {shirts.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <div className="grid grid-cols-2 gap-3">
          <Field label={DAY_INFO_LABEL.arriveBy}>
            <Input type="time" value={form.arriveBy ?? ''} onChange={set('arriveBy')} />
          </Field>
          <Field label={DAY_INFO_LABEL.meetAt}>
            <Input value={form.meetAt ?? ''} onChange={set('meetAt')} maxLength={200} />
          </Field>
        </div>
        <Field label={DAY_INFO_LABEL.bring}>
          <Input value={form.bring ?? ''} onChange={set('bring')} maxLength={200} />
        </Field>
        <Field label={DAY_INFO_LABEL.notes}>
          <Textarea value={form.notes ?? ''} onChange={set('notes')} rows={3} />
        </Field>
        {others.length > 0 && (
          <Checkbox
            label={`Copy this to the other day${others.length === 1 ? '' : 's'} too (${others.map(formatShortDay).join(', ')})`}
            checked={copy}
            onChange={(e) => setCopy(e.target.checked)}
          />
        )}
      </form>
    </Modal>
  )
}

/* ---------- my part of the day ---------- */

interface MyShift {
  key: string
  label: string
  schedule: string
  position: string
  state: ShiftState
  note?: string
  /** I was marked as a no-show for it. */
  missed: boolean
  /** I am covering it for someone else. */
  covering: boolean
}

/** One person's shifts across the day's schedules, including ones they cover as a replacement. */
function myShifts(schedules: Schedule[], userId: string, liveFor: (s: Schedule) => LiveRows): MyShift[] {
  const mine: MyShift[] = []
  for (const s of schedules) {
    const live = liveFor(s)
    for (const row of s.rows) {
      for (const col of s.columns) {
        const assigned = row.assignments[col.id] === userId
        const covering = row.absences?.[col.id]?.replacementId === userId
        if (!assigned && !covering) continue
        mine.push({
          key: `${s.id}|${row.id}|${col.id}`,
          label: describeRow(s.mode, row),
          schedule: s.title || SCHEDULE_KIND_LABEL[s.kind],
          position: col.label,
          state: live.stateOf(row.id),
          note: row.label,
          missed: assigned && Boolean(row.absences?.[col.id]),
          covering,
        })
      }
    }
  }
  return mine
}

const nextOf = (mine: MyShift[]) => mine.find((m) => m.state !== 'done' && m.state !== 'now' && !m.missed)

/** The two things that change during the day, first and biggest: am I on now, and when am I next. */
function NowNext({ mine }: { mine: MyShift[] }) {
  const onNow = mine.filter((m) => m.state === 'now' && !m.missed)
  const next = nextOf(mine)
  if (onNow.length === 0 && !next) return null
  return (
    <div className="grid gap-3 sm:grid-cols-2 [&>*:only-child]:col-span-full">
      {onNow.map((m) => (
        <div key={m.key} className="rounded-card border border-success-border bg-success-soft px-4 py-3" data-me-now>
          <p className="text-xs font-semibold uppercase tracking-wide text-success-ink">● You are on now</p>
          <p className="text-2xl font-semibold">{m.label}</p>
          <p className="text-sm text-ink-muted">
            {m.schedule} · {m.position}
          </p>
        </div>
      ))}
      {next && (
        <div className="rounded-card border border-info-border bg-info-soft px-4 py-3" data-me-next>
          <p className="text-xs font-semibold uppercase tracking-wide text-info-ink">Your next shift</p>
          <p className="text-2xl font-semibold">{next.label}</p>
          <p className="text-sm text-ink-muted">
            {next.schedule} · {next.position}
          </p>
        </div>
      )}
    </div>
  )
}

/** Every shift the signed-in person has on this day. */
function MyDay({ mine }: { mine: MyShift[] }) {
  const next = nextOf(mine)
  return (
    <Card data-my-day>
      <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
        <h2 className="text-sm font-semibold">My day</h2>
        <Badge tone={mine.length ? 'brand' : 'neutral'}>
          {mine.length} shift{mine.length === 1 ? '' : 's'}
        </Badge>
      </div>
      {mine.length === 0 ? (
        <p className="px-4 py-5 text-sm text-ink-muted">You have no shifts on this day.</p>
      ) : (
        <ul className="divide-y divide-border">
          {mine.map((m) => (
            <li key={m.key} className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm', m.state === 'done' && 'opacity-60')}>
              <span className={cn('font-semibold', m.missed && 'line-through')}>{m.label}</span>
              <span className="text-ink-muted">
                {m.schedule} · {m.position}
                {m.note ? ` · ${m.note}` : ''}
              </span>
              <span className="ml-auto flex gap-1">
                {m.covering && <Badge tone="brand">Covering</Badge>}
                {m.missed && <Badge tone="warning">Marked no-show</Badge>}
                {m.state === 'now' && !m.missed && <Badge tone="success">● On now</Badge>}
                {m === next && <Badge className="bg-info-soft text-info-ink">Next</Badge>}
                {m.state === 'done' && <Badge>Done</Badge>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/* ---------- who is on, for mentors and coaches: one line per schedule ---------- */

function WhoIsOn({ event, schedules }: { event: TeamEvent; schedules: Schedule[] }) {
  const { liveFor } = useScheduling()
  return (
    <Card>
      <h2 className="border-b border-border px-4 py-2.5 text-sm font-semibold">Who is on</h2>
      {schedules.length === 0 ? (
        <p className="px-4 py-5 text-sm text-ink-muted">No schedules for this day. Build them in the Schedule module.</p>
      ) : (
        <ul className="divide-y divide-border">
          {schedules.map((s) => {
            const { current, next } = liveFor(s)
            const title = s.title || SCHEDULE_KIND_LABEL[s.kind]
            return (
              <li key={s.id} data-schedule={title} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm">
                <span className="font-semibold">{title}</span>
                <StatusBadge schedule={s} quietWhenPublished />
                <span className="text-ink-muted">
                  {current ? (
                    <>
                      <span className="font-semibold text-success-ink">● on now {describeRow(s.mode, current)}</span>
                      {next ? ` · next ${describeRow(s.mode, next)}` : ' · last shift'}
                    </>
                  ) : next ? (
                    `next ${describeRow(s.mode, next)}`
                  ) : (
                    'nothing on'
                  )}
                </span>
                <Link to={`/schedule/${event.id}/${s.id}`} className="ml-auto">
                  <Button variant="ghost" size="sm">
                    Open sheet
                  </Button>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
