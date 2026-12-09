import { useState } from 'react'
import { AREAS, AREA_LABEL, EXPERIENCE_LEVELS, cleanRequirement, fullName, matchLabel, normalizeMatch, requirementGap, requirementLabel, type Absence, type ExperienceLevel, type Person, type PositionRequirement, type Schedule, type ScheduleColumn, type ScheduleRow } from '@overture/shared'
import { combineLocal, toHHMM } from '@/core/dates'
import { toast } from '@/core/toast'
import { Button, PlusIcon, ToggleChips, TrashIcon, cn } from '@/components/ui'
import { PersonChip } from './PersonChip'
import { getDragPayload, hasPersonPayload, setDragPayload, type DragPayload } from './dnd'

/** Key for the clash lookup: one person in one row of this schedule. */
export const clashKey = (rowId: string, personId: string) => `${rowId}|${personId}`

interface GridProps {
  schedule: Schedule
  people: Person[]
  /** The cell a clicked name will go into (click a cell, then a name in the people list). */
  target?: { rowId: string; colId: string } | null
  onTarget?: (cell: { rowId: string; colId: string }) => void
  /** Who the cell picker offers (the people going to the event). Defaults to everyone. */
  pickFrom?: Person[]
  canEdit: boolean
  currentUserId?: string
  /** "lg" is the large wall-display size used by the read-only full-screen view. */
  size?: 'md' | 'lg'
  /** clashKey -> where else that person is booked at the same time (other schedules of this event). */
  clashes?: Map<string, string[]>
  /** Day-of markers (from the Live board): which row is on now and which is up next. */
  live?: { currentRowId?: string; nextRowId?: string }
  onChange: (fn: (s: Schedule) => Schedule) => void
}

/** Keep a row's attendance marks only for cells whose assigned person did not change. */
function withAssignments(row: ScheduleRow, assignments: Record<string, string>): ScheduleRow {
  const kept = Object.fromEntries(Object.entries(row.absences ?? {}).filter(([colId]) => assignments[colId] && assignments[colId] === row.assignments[colId]))
  const { absences: _old, ...rest } = row
  return Object.keys(kept).length ? { ...rest, assignments, absences: kept } : { ...rest, assignments }
}

/**
 * The spreadsheet. Rows = shifts (a match or a range of matches, or a time
 * block), columns = positions, one person per cell. Drag names in from the
 * roster panel, drag between cells to move or swap, or click a cell to pick.
 * A position can ask for certain areas and experience levels (the line under
 * its name); a student who does not fit cannot be placed there. Amber marks
 * someone who was placed before the position started asking for something.
 * Red cells: the person is in two positions of the row, or is booked in
 * another schedule of the event at the same time (hover for details).
 */
export function ScheduleGrid({ schedule, people, pickFrom, target, onTarget, canEdit, currentUserId, size = 'md', clashes, live, onChange }: GridProps) {
  const personById = new Map(people.map((p) => [p.id, p]))
  const lg = size === 'lg'

  /** Says why (as a toast) and returns true when this person may not go in this position. */
  const refused = (personId: string, colId: string) => {
    const col = schedule.columns.find((c) => c.id === colId)
    const person = personById.get(personId)
    const gap = person && requirementGap(person, col?.requires)
    if (!person || !col || !gap) return false
    toast.warning(`${fullName(person)} ${gap}, and ${col.label} asks for ${requirementLabel(col.requires)}.`)
    return true
  }

  const assign = (rowId: string, colId: string, personId: string | null) => {
    if (personId && refused(personId, colId)) return
    onChange((s) => ({
      ...s,
      rows: s.rows.map((r) => {
        if (r.id !== rowId) return r
        const assignments = { ...r.assignments }
        if (personId) assignments[colId] = personId
        else delete assignments[colId]
        return withAssignments(r, assignments)
      }),
    }))
  }

  const drop = (rowId: string, colId: string, payload: DragPayload) => {
    if (refused(payload.personId, colId)) return
    // A swap sends whoever was in the cell to where the dragged name came from: they must fit there too.
    const swapped = payload.from && !(payload.from.rowId === rowId && payload.from.colId === colId) ? schedule.rows.find((r) => r.id === rowId)?.assignments[colId] : undefined
    if (swapped && payload.from && refused(swapped, payload.from.colId)) return
    onChange((s) => {
      const target = s.rows.find((r) => r.id === rowId)
      const displaced = target?.assignments[colId]
      return {
        ...s,
        rows: s.rows.map((r) => {
          const a = { ...r.assignments }
          if (payload.from && r.id === payload.from.rowId) {
            // Moving out of a cell: leave the displaced person there (swap) or clear it.
            if (displaced && !(payload.from.rowId === rowId && payload.from.colId === colId)) a[payload.from.colId] = displaced
            else delete a[payload.from.colId]
          }
          if (r.id === rowId) a[colId] = payload.personId
          return withAssignments(r, a)
        }),
      }
    })
  }

  const updateRow = (rowId: string, patch: Partial<ScheduleRow>) =>
    onChange((s) => ({ ...s, rows: s.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)) }))

  const removeRow = (row: ScheduleRow) => {
    if (Object.keys(row.assignments).length && !confirm('Remove this row and its assignments?')) return
    onChange((s) => ({ ...s, rows: s.rows.filter((r) => r.id !== row.id) }))
  }

  const updateColumn = (colId: string, label: string) =>
    onChange((s) => ({ ...s, columns: s.columns.map((c) => (c.id === colId ? { ...c, label } : c)) }))

  const requireOf = (colId: string, requires: PositionRequirement | undefined) =>
    onChange((s) => ({ ...s, columns: s.columns.map((c) => (c.id === colId ? { id: c.id, label: c.label, ...(requires ? { requires } : {}) } : c)) }))

  const removeColumn = (col: ScheduleColumn) => {
    const used = schedule.rows.some((r) => r.assignments[col.id])
    if (used && !confirm(`Remove the "${col.label}" position and everyone assigned to it?`)) return
    onChange((s) => ({
      ...s,
      columns: s.columns.filter((c) => c.id !== col.id),
      rows: s.rows.map((r) => {
        const a = { ...r.assignments }
        delete a[col.id]
        return withAssignments(r, a)
      }),
    }))
  }

  const addColumn = () => onChange((s) => ({ ...s, columns: [...s.columns, { id: crypto.randomUUID(), label: `Position ${s.columns.length + 1}` }] }))

  const addRows = (n: number) =>
    onChange((s) => {
      const rows = [...s.rows]
      for (let i = 0; i < n; i++) rows.push(nextRow(s.mode, rows, s.day))
      return { ...s, rows }
    })

  // First column: wide enough for "Q13 – Q16", or for two 12-hour time boxes on by-time schedules.
  const headerWidth = lg ? 224 : canEdit && schedule.mode === 'time' ? 244 : 176

  return (
    <div className="min-w-0 flex-1" data-sheet>      <div className={cn('overflow-x-auto bg-surface', !lg && 'rounded-card border border-border')}>
        {/*
          Fixed layout: positions share the available width evenly and long names shorten with an
          ellipsis, instead of the longest name deciding the column width. The minimum width makes
          the sheet scroll sideways only when there are too many positions to fit.
        */}
        <table
          className={cn('w-full table-fixed border-collapse', lg ? 'text-base' : 'text-sm')}
          style={{ minWidth: headerWidth + schedule.columns.length * (lg ? 150 : 112) + (canEdit ? 40 : 0) }}
        >
          <thead>
            <tr className={cn('bg-surface-muted text-left text-ink', lg ? 'text-base' : 'text-sm')}>
              <th className="sticky left-0 z-10 border-b border-r border-border bg-surface-muted px-3 py-2.5 font-semibold" style={{ width: headerWidth }}>
                {schedule.mode === 'match' ? 'Match' : 'Time'}
              </th>
              {schedule.columns.map((col) => (
                <th key={col.id} className={cn('border-b border-r border-border px-1.5 py-1.5 font-semibold', lg ? 'min-w-44' : 'min-w-[7rem]')}>
                  {canEdit ? (
                    <>
                      <div className="flex items-center gap-1">
                        <input
                          value={col.label}
                          onChange={(e) => updateColumn(col.id, e.target.value)}
                          className="h-8 w-full min-w-0 rounded border border-transparent bg-transparent px-1.5 text-sm font-semibold text-ink hover:border-border focus:border-brand-500 focus:bg-surface focus:outline-none"
                        />
                        <button type="button" onClick={() => removeColumn(col)} aria-label={`Remove ${col.label}`} className="rounded p-1 text-ink-muted hover:bg-surface hover:text-danger">
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <RequirementEditor column={col} onChange={(r) => requireOf(col.id, r)} />
                    </>
                  ) : (
                    <span className="block px-1.5 py-1">
                      <span className="block truncate">{col.label}</span>
                      {col.requires && <span className="block truncate text-xs font-normal text-ink-muted">{requirementLabel(col.requires)}</span>}
                    </span>
                  )}
                </th>
              ))}
              {canEdit && (
                <th className="w-10 border-b border-border px-1 py-1">
                  {/* Icon only: a text label here costs a whole column of width, which pushes a 6-position scouting sheet into scrolling. */}
                  <Button variant="ghost" size="sm" onClick={addColumn} className="px-2" aria-label="Add position" title="Add position">
                    <PlusIcon className="h-4 w-4" />
                  </Button>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {schedule.rows.map((row) => {
              const seen = new Map<string, number>()
              for (const pid of Object.values(row.assignments)) seen.set(pid, (seen.get(pid) ?? 0) + 1)
              const mine = currentUserId
                ? Object.values(row.assignments).includes(currentUserId) || Object.values(row.absences ?? {}).some((a) => a.replacementId === currentUserId)
                : false
              const liveState = row.id === live?.currentRowId ? 'now' : row.id === live?.nextRowId ? 'next' : undefined
              return (
                <tr key={row.id} className={cn('group/row', liveState === 'now' ? 'bg-success-soft' : liveState === 'next' ? 'bg-info-soft' : mine ? 'bg-brand-50/40' : 'hover:bg-surface-muted/60')}>
                  <th
                    scope="row"
                    className={cn(
                      'sticky left-0 z-10 border-b border-r border-border px-2 text-left font-normal',
                      lg ? 'py-2' : 'py-1.5',
                      liveState === 'now' ? 'bg-success-soft' : liveState === 'next' ? 'bg-info-soft' : 'bg-surface',
                    )}
                  >
                    {liveState && (
                      <span className={cn('mb-0.5 block text-[10px] font-semibold uppercase tracking-wide', liveState === 'now' ? 'text-success-ink' : 'text-info-ink', lg && 'text-xs')}>
                        {liveState === 'now' ? '● On now' : 'Up next'}
                      </span>
                    )}
                    <RowHeader row={row} mode={schedule.mode} day={schedule.day} canEdit={canEdit} lg={lg} onChange={(patch) => updateRow(row.id, patch)} onRemove={() => removeRow(row)} />
                  </th>
                  {schedule.columns.map((col) => {
                    const pid = row.assignments[col.id]
                    const elsewhere = pid ? clashes?.get(clashKey(row.id, pid)) : undefined
                    const twiceInRow = pid ? (seen.get(pid) ?? 0) > 1 : false
                    const person = pid ? personById.get(pid) : undefined
                    // Someone placed before the position asked for this. Planning information: only editors see it.
                    const gap = canEdit && person ? requirementGap(person, col.requires) : undefined
                    const note = [
                      twiceInRow ? 'In two positions of this row' : null,
                      ...(elsewhere ?? []).map((w) => `Also in ${w}`),
                      gap ? `${col.label} asks for ${requirementLabel(col.requires)}: ${person!.firstName} ${gap}` : null,
                    ]
                      .filter(Boolean)
                      .join('\n')
                    const absence = pid ? row.absences?.[col.id] : undefined
                    return (
                      <Cell
                        key={col.id}
                        person={person}
                        requires={col.requires}
                        personId={pid}
                        people={pickFrom ?? people}
                        canEdit={canEdit}
                        lg={lg}
                        tone={twiceInRow || elsewhere ? 'conflict' : gap ? 'warn' : pid && pid === currentUserId ? 'me' : 'default'}
                        note={note || undefined}
                        absence={absence}
                        replacement={absence?.replacementId ? personById.get(absence.replacementId) : undefined}
                        replacementIsMe={Boolean(absence?.replacementId && absence.replacementId === currentUserId)}
                        targeted={Boolean(canEdit && target && target.rowId === row.id && target.colId === col.id)}
                        onTarget={() => onTarget?.({ rowId: row.id, colId: col.id })}
                        onAssign={(id) => assign(row.id, col.id, id)}
                        onDrop={(payload) => drop(row.id, col.id, payload)}
                        onDragStart={(e) => pid && setDragPayload(e, { personId: pid, from: { rowId: row.id, colId: col.id } })}
                      />
                    )
                  })}
                  {canEdit && <td className="border-b border-border" />}
                </tr>
              )
            })}
            {schedule.rows.length === 0 && (
              <tr>
                <td colSpan={schedule.columns.length + 2} className="px-4 py-8 text-center text-sm text-ink-muted">
                  {canEdit ? 'No rows yet. Add matches or time blocks below.' : 'Nothing scheduled yet.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {canEdit && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => addRows(1)}>
            <PlusIcon className="h-4 w-4" /> Add {schedule.mode === 'match' ? 'match' : 'time block'}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => addRows(10)}>
            Add 10
          </Button>
          <span className="text-xs text-ink-muted">
            {schedule.mode === 'match' ? 'Fill the second box to make one shift cover a range, e.g. Q5 to Q12.' : 'Each row is a start–end block. The note is optional.'}
          </span>
        </div>
      )}
    </div>
  )
}

/** Short label for a row, e.g. "Q5–Q12" or "09:00–10:30". The day is the schedule's, so it is not repeated. */
export function describeRow(mode: Schedule['mode'], row: ScheduleRow): string {
  if (mode === 'match') return matchLabel(row) || '(no match)'
  if (!row.start || !row.end) return '(no time)'
  return `${toHHMM(row.start)}–${toHHMM(row.end)}`
}

/* ---------- row header: match or match range / time range, plus a note ---------- */

function RowHeader({
  row,
  mode,
  day,
  canEdit,
  lg,
  onChange,
  onRemove,
}: {
  row: ScheduleRow
  mode: Schedule['mode']
  /** The schedule's day: time rows are always on it. */
  day: string
  canEdit: boolean
  lg: boolean
  onChange: (patch: Partial<ScheduleRow>) => void
  onRemove: () => void
}) {
  if (!canEdit) {
    return (
      <span>
        <span className={cn('font-semibold', lg ? 'text-xl' : 'text-base')}>
          {mode === 'match' ? matchLabel(row) : `${row.start ? toHHMM(row.start) : '—'} – ${row.end ? toHHMM(row.end) : '—'}`}
        </span>
        {row.label && <span className="block text-xs text-ink-muted">{row.label}</span>}
      </span>
    )
  }

  const cellInput = 'h-8 rounded border border-transparent bg-transparent px-1.5 hover:border-border focus:border-brand-500 focus:bg-surface focus:outline-none'
  // Room for "10:00 AM"; the browser's clock icon is hidden because typing or arrow keys are enough here.
  const timeInput = 'w-[6.25rem] [&::-webkit-calendar-picker-indicator]:hidden'
  // "14" and "Q14" are the same match: on leaving the box, show the one spelling we keep.
  const tidy = (which: 'matchFrom' | 'matchTo', value: string) => {
    const clean = normalizeMatch(value)
    if (clean !== value) onChange({ [which]: clean || undefined })
  }
  const setTime = (which: 'start' | 'end', hhmm: string) => hhmm && onChange({ [which]: combineLocal(day, hhmm) })

  return (
    <div className="flex items-start gap-1">
      <div className="flex flex-col gap-0.5">
        {mode === 'match' ? (
          <div className="flex items-center gap-0.5">
            <input value={row.matchFrom ?? ''} onChange={(e) => onChange({ matchFrom: e.target.value })} onBlur={(e) => tidy('matchFrom', e.target.value)} placeholder="Q1" aria-label="From match" className={cn(cellInput, 'w-16 text-base font-semibold')} />
            <span className="text-ink-muted">–</span>
            <input value={row.matchTo ?? ''} onChange={(e) => onChange({ matchTo: e.target.value || undefined })} onBlur={(e) => tidy('matchTo', e.target.value)} placeholder="to" aria-label="To match (optional)" className={cn(cellInput, 'w-16 text-base font-semibold')} />
          </div>
        ) : (
            <div className="flex items-center gap-0.5">
              <input type="time" value={row.start ? toHHMM(row.start) : ''} onChange={(e) => setTime('start', e.target.value)} aria-label="Start time" className={cn(cellInput, timeInput, 'text-sm font-semibold')} />
              <span className="text-ink-muted">–</span>
              <input type="time" value={row.end ? toHHMM(row.end) : ''} onChange={(e) => setTime('end', e.target.value)} aria-label="End time" className={cn(cellInput, timeInput, 'text-sm font-semibold')} />
            </div>

        )}
        <input value={row.label ?? ''} onChange={(e) => onChange({ label: e.target.value || undefined })} placeholder="Add a note" aria-label="Note" className={cn(cellInput, 'h-6 w-full text-xs text-ink-muted')} />
      </div>
      <button type="button" onClick={onRemove} aria-label="Remove row" className="ml-auto rounded p-1 text-ink-muted opacity-0 transition-opacity group-hover/row:opacity-100 hover:bg-surface-muted hover:text-danger focus:opacity-100">
        <TrashIcon className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

/* ---------- what a position asks for ---------- */

/**
 * The line under a position's name: who it is meant for. Closed, it reads
 * "Anyone" or e.g. "Mechanical, Software · Level 2+"; clicking it opens two
 * rows of chips, and any number of each can be on. None on (or all on) asks nothing.
 */
function RequirementEditor({ column, onChange }: { column: ScheduleColumn; onChange: (r: PositionRequirement | undefined) => void }) {
  const [open, setOpen] = useState(false)
  const r = column.requires
  const set = (patch: PositionRequirement) => onChange(cleanRequirement({ ...r, ...patch }))
  const label = requirementLabel(r)
  return (
    <div data-requires>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        title={`${label || 'Anyone'}. Click to choose which areas and experience levels this position is for.`}
        className={cn('block w-full truncate rounded px-1.5 text-left text-xs font-normal hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500', r ? 'text-brand-ink' : 'text-ink-muted')}
      >
        {label || 'Anyone'}
      </button>
      {open && (
        <div className="mt-1 grid gap-1.5 px-1 pb-1">
          <ToggleChips size="sm" label={`Areas for ${column.label}`} value={r?.areas ?? []} onChange={(areas) => set({ areas })} choices={AREAS.map((a) => ({ id: a, label: AREA_LABEL[a] }))} />
          <ToggleChips
            size="sm"
            label={`Levels for ${column.label}`}
            value={(r?.levels ?? []).map(String)}
            onChange={(levels) => set({ levels: levels.map((l) => Number(l) as ExperienceLevel) })}
            choices={EXPERIENCE_LEVELS.map((l) => ({ id: String(l), label: `Level ${l}` }))}
          />
        </div>
      )}
    </div>
  )
}

/* ---------- one cell ---------- */

function Cell({
  person,
  personId,
  people,
  requires,
  canEdit,
  lg,
  tone,
  note,
  absence,
  replacement,
  replacementIsMe,
  targeted,
  onTarget,
  onAssign,
  onDrop,
  onDragStart,
}: {
  person?: Person
  personId?: string
  people: Person[]
  /** What the position asks for; the pick-list marks the people who do not fit. */
  requires?: PositionRequirement
  canEdit: boolean
  lg: boolean
  tone: 'default' | 'me' | 'conflict' | 'warn'
  /** Why the cell is flagged; shown on hover. */
  note?: string
  /** Set when the assigned person failed to attend. */
  absence?: Absence
  replacement?: Person
  replacementIsMe?: boolean
  /** This is the cell a clicked name goes into. */
  targeted?: boolean
  onTarget?: () => void
  onAssign: (personId: string | null) => void
  onDrop: (payload: DragPayload) => void
  onDragStart: (e: React.DragEvent) => void
}) {
  const [over, setOver] = useState(false)
  const [picking, setPicking] = useState(false)

  const offered = person && !people.some((p) => p.id === person.id) ? [...people, person] : people
  const active = offered.filter((p) => p.active || p.id === personId).sort((a, b) => a.lastName.localeCompare(b.lastName))
  const students = active.filter((p) => p.role === 'student')
  const staff = active.filter((p) => p.role !== 'student')
  const chipTone = absence ? 'absent' : tone
  const absentTitle = absence ? ['Failed to attend', absence.note, note].filter(Boolean).join('\n') : note

  /** Second line of a no-show cell: who covered. Attendance is recorded on the Live board, not here. */
  const coverLine = absence && (
    <div className={cn('flex items-center gap-1 px-1 text-warning-ink', lg ? 'text-sm' : 'text-xs')}>
      <span aria-hidden>↳</span>
      <span className={cn(replacementIsMe && 'font-semibold text-brand-ink')}>{replacement ? fullName(replacement) : 'No replacement'}</span>
    </div>
  )

  if (!canEdit) {
    return (
      <td className={cn('border-b border-r border-border align-middle', lg ? 'p-2' : 'p-1.5', tone === 'conflict' && !absence && 'bg-danger-soft')}>
        {person ? (
          <PersonChip person={person} tone={chipTone} title={absentTitle} block large={lg} />
        ) : (
          <span className={cn('flex items-center justify-center rounded-md border border-dashed border-border text-ink-muted', lg ? 'h-11' : 'h-9')}>—</span>
        )}
        {coverLine}
      </td>
    )
  }

  return (
    <td
      data-targeted={targeted || undefined}
      className={cn('border-b border-r border-border p-1.5 align-middle transition-colors', over && 'bg-brand-100', tone === 'conflict' && 'bg-danger-soft', targeted && 'bg-brand-50 outline outline-2 -outline-offset-2 outline-brand-500')}
      onDragOver={(e) => {
        if (!hasPersonPayload(e)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = e.dataTransfer.effectAllowed === 'move' ? 'move' : 'copy'
        if (!over) setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const payload = getDragPayload(e)
        if (payload) onDrop(payload)
      }}
    >
      {picking ? (
        <select
          autoFocus
          value={personId ?? ''}
          onChange={(e) => {
            onAssign(e.target.value || null)
            setPicking(false)
          }}
          onBlur={() => setPicking(false)}
          onKeyDown={(e) => e.key === 'Escape' && setPicking(false)}
          className="h-9 w-full rounded-md border border-brand-500 bg-surface px-1.5 text-sm focus:outline-none"
        >
          <option value="">— empty —</option>
          <optgroup label="Students">
            {students.map((p) => (
              <option key={p.id} value={p.id} disabled={Boolean(requirementGap(p, requires)) && p.id !== personId}>
                {fullName(p)}
                {requirementGap(p, requires) ? ' (does not fit)' : ''}
              </option>
            ))}
          </optgroup>
          {staff.length > 0 && (
            <optgroup label="Mentors & coaches">
              {staff.map((p) => (
                <option key={p.id} value={p.id}>
                  {fullName(p)}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      ) : person || personId ? (
        <div className="flex flex-col justify-center gap-0.5">
          <PersonChip person={person} tone={chipTone} title={absentTitle} block draggable
            onDragStart={onDragStart}
            onClick={() => {
              setPicking(true)
              onTarget?.()
            }}
            onRemove={() => onAssign(null)}
            grip={false}
          />
          {coverLine}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setPicking(true)
            onTarget?.()
          }}
          className="flex h-9 w-full items-center justify-center rounded-md border border-dashed border-border text-ink-muted hover:border-brand-500 hover:bg-brand-50 hover:text-brand-ink"
          aria-label="Assign someone"
        >
          <PlusIcon className="h-4 w-4" />
        </button>
      )}
    </td>
  )
}

/* ---------- helpers ---------- */

/** A sensible next row: the match after the previous row's last match, or the time block right after the previous one. */
function nextRow(mode: Schedule['mode'], rows: ScheduleRow[], day: string): ScheduleRow {
  const last = rows[rows.length - 1]
  const base: ScheduleRow = { id: crypto.randomUUID(), assignments: {} }
  if (mode === 'match') {
    const prev = last ? last.matchTo || last.matchFrom : undefined
    const m = prev?.match(/^(.*?)(\d+)$/)
    return { ...base, matchFrom: m ? `${m[1]}${Number(m[2]) + 1}` : `Q${rows.length + 1}` }
  }
  if (last?.start && last.end) {
    const dur = Date.parse(last.end) - Date.parse(last.start)
    return { ...base, start: last.end, end: new Date(Date.parse(last.end) + dur).toISOString() }
  }
  return { ...base, start: combineLocal(day, '08:00'), end: combineLocal(day, '09:00') }
}
