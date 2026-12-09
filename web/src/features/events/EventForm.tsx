import { useState, type FormEvent } from 'react'
import { PROGRAMS, PROGRAM_INFO, type Program, type TeamEvent } from '@overture/shared'
import { newId } from '@/core/ids'
import { todayYmd } from '@/core/dates'
import { useAuth } from '@/core/auth/AuthContext'
import { useSeasons } from '@/core/store/SeasonStore'
import { Button, Field, Input, Modal, Select, Textarea } from '@/components/ui'

interface Props {
  initial?: TeamEvent
  /** Preselected category for new events. */
  defaultProgram?: Program
  onClose: () => void
  onSave: (e: TeamEvent) => void
}

export function EventForm({ initial, defaultProgram, onClose, onSave }: Props) {
  const { user } = useAuth()
  const { currentSeason } = useSeasons()
  // Only programs that are part of the active season can hold events.
  const seasonPrograms = PROGRAMS.filter((p) => currentSeason?.programs[p])

  const [name, setName] = useState(initial?.name ?? '')
  const [program, setProgram] = useState<Program>(initial?.program ?? defaultProgram ?? seasonPrograms[0] ?? 'FRC')
  const [startDate, setStartDate] = useState(initial?.startDate ?? todayYmd())
  const [endDate, setEndDate] = useState(initial?.endDate ?? todayYmd())
  const [location, setLocation] = useState(initial?.location ?? '')
  const [notes, setNotes] = useState(initial?.notes ?? '')
  const [errors, setErrors] = useState<{ name?: string; dates?: string; program?: string }>({})

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const errs: typeof errors = {}
    if (!name.trim()) errs.name = 'Required'
    if (!startDate || !endDate) errs.dates = 'Both dates are required'
    else if (endDate < startDate) errs.dates = 'End date is before start date'
    if (!seasonPrograms.includes(program)) errs.program = 'That program is not part of this season'
    setErrors(errs)
    if (Object.keys(errs).length || !user || !currentSeason) return
    onSave({
      id: initial?.id ?? newId(),
      seasonId: initial?.seasonId ?? currentSeason.id,
      createdBy: initial?.createdBy ?? user.id,
      createdAt: initial?.createdAt ?? new Date().toISOString(),
      name: name.trim(),
      program,
      startDate,
      endDate,
      location: location.trim() || undefined,
      notes: notes.trim() || undefined,
    })
    onClose()
  }

  return (
    <Modal
      open
      title={initial ? 'Edit event' : 'New event'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="event-form">
            {initial ? 'Save changes' : 'Create event'}
          </Button>
        </>
      }
    >
      <form id="event-form" onSubmit={submit} className="grid gap-4">
        <Field label="Event name" error={errors.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus placeholder="Regional, League Meet 2, Scrimmage…" />
        </Field>
        <Field label="Category" error={errors.program} hint="Which program's season this event belongs to. Anyone from any program can take part.">
          <Select value={program} onChange={(e) => setProgram(e.target.value as Program)}>
            {seasonPrograms.map((p) => (
              <option key={p} value={p}>
                {p} · {PROGRAM_INFO[p].team}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="First day" error={errors.dates}>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="Last day">
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Location">
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Venue, city" />
        </Field>
        <Field label="Notes">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Load-in time, hotel, links…" />
        </Field>
      </form>
    </Modal>
  )
}
