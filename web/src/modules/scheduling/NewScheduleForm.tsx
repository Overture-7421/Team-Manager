import { useState, type FormEvent } from 'react'
import {
  ONE_PER_DAY,
  SCHEDULE_KINDS,
  SCHEDULE_KIND_LABEL,
  SCHEDULE_MODES,
  SCHEDULE_MODE_LABEL,
  dayPhase,
  defaultColumnLabels,
  defaultMode,
  type Schedule,
  type ScheduleKind,
  type ScheduleMode,
  type TeamEvent,
} from '@overture/shared'
import { formatShortDay } from '@/core/dates'
import { useAuth } from '@/core/auth/AuthContext'
import { Button, Field, Input, Modal, Select } from '@/components/ui'
import { eventDays, slotTaken, startingDay } from './days'

/** The "new schedule" dialog: which day, which kind, how its rows work. */
export function NewScheduleForm({
  event,
  schedules,
  day: shownDay,
  onClose,
  onCreate,
}: {
  event: TeamEvent
  schedules: Schedule[]
  /** The day on screen, offered first when it can still be added to. */
  day?: string
  onClose: () => void
  onCreate: (day: string, kind: ScheduleKind, mode: ScheduleMode, title: string) => void
}) {
  const { can } = useAuth()
  // A finished day is a record: only coaches can still add to it.
  const open = (d: string) => can('schedule.create', { dayDone: dayPhase(d) === 'done' })
  const days = eventDays(event)
  // A day holds one pit and one scouting schedule, so offer the first kind that is still free.
  const taken = (d: string, k: ScheduleKind) => slotTaken(schedules, event.id, d, k)
  const freeKind = (d: string) => SCHEDULE_KINDS.find((k) => !taken(d, k)) ?? 'general'
  const wanted = shownDay ?? startingDay(event)
  const firstDay = open(wanted) ? wanted : (days.find(open) ?? wanted)
  const [day, setDay] = useState(firstDay)
  const [kind, setKind] = useState<ScheduleKind>(() => freeKind(firstDay))
  const [mode, setMode] = useState<ScheduleMode>(() => defaultMode(freeKind(firstDay)))
  const [title, setTitle] = useState('')

  const chooseKind = (next: ScheduleKind) => {
    setKind(next)
    setMode(defaultMode(next)) // competitions default to matches, general schedules to the clock
  }
  const chooseDay = (next: string) => {
    setDay(next)
    if (taken(next, kind)) chooseKind(freeKind(next))
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onCreate(day, kind, mode, title.trim())
    onClose()
  }
  const full = ONE_PER_DAY.filter((k) => taken(day, k))

  return (
    <Modal
      open
      title="New schedule"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="schedule-form">
            Create draft
          </Button>
        </>
      }
    >
      <form id="schedule-form" onSubmit={submit} className="grid gap-4">
        <Field
          label="Day"
          hint={
            full.length
              ? `This day already has a ${full.map((k) => SCHEDULE_KIND_LABEL[k].toLowerCase()).join(' and a ')}. A day can have only one of each.`
              : 'Each day has one pit schedule and one scouting schedule at most. General schedules are unlimited.'
          }
        >
          <Select value={day} onChange={(e) => chooseDay(e.target.value)} disabled={days.length === 1}>
            {days.map((d) => (
              <option key={d} value={d} disabled={!open(d)}>
                {formatShortDay(d)}
                {open(d) ? '' : ' (over)'}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kind" hint={`Starts with: ${defaultColumnLabels(kind).join(', ')}`}>
            <Select value={kind} onChange={(e) => chooseKind(e.target.value as ScheduleKind)}>
              {SCHEDULE_KINDS.map((k) => (
                <option key={k} value={k} disabled={taken(day, k)}>
                  {SCHEDULE_KIND_LABEL[k]}
                  {taken(day, k) ? ' (this day has one)' : ''}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Rows are" hint={mode === 'match' ? 'One row per match (Q1, Q2…)' : 'One row per time block (9:00–10:30…)'}>
            <Select value={mode} onChange={(e) => setMode(e.target.value as ScheduleMode)}>
              {SCHEDULE_MODES.map((m) => (
                <option key={m} value={m}>
                  {SCHEDULE_MODE_LABEL[m]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Title (optional)" hint='e.g. "Morning crew". Useful when a day has several general schedules.'>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </Field>
        <p className="text-xs text-ink-muted">
          Use "General schedule" for events that are not competitions, such as outreach or demos. Schedules start as drafts; students see them only after a coach
          publishes, and only complete schedules can be published.
        </p>
      </form>
    </Modal>
  )
}
