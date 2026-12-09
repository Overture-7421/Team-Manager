import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SCHEDULE_KIND_LABEL, SCHEDULE_MODE_LABEL, MAX_SHIFTS_IN_A_ROW, dayPhase, hasParticipantList, isGoing, findClashes, findMisfits, findStreaks, hasPendingChanges, fullName, peopleInSchedule, requirementGap, requirementLabel, scheduleCompleteness, type Schedule, type TeamEvent } from '@overture/shared'
import { formatShortDay } from '@/core/dates'
import { toast } from '@/core/toast'
import { useAuth } from '@/core/auth/AuthContext'
import { usePeople } from '@/core/store/PeopleStore'
import { Badge, Button, Menu, ProgramBadge, XIcon, cn, type MenuItem } from '@/components/ui'
import { useScheduling } from './SchedulingStore'
import { StatusBadge } from './StatusBadge'
import { PrintSheet } from './PrintSheet'
import { ParticipantsForm } from '@/features/events/ParticipantsForm'
import { AttendanceRecord } from './LiveBoard'
import { useSeasons } from '@/core/store/SeasonStore'
import { formatDate } from '@/core/dates'
import { ScheduleGrid, clashKey, describeRow } from './ScheduleGrid'
import { PeoplePanel } from './PeoplePanel'

type SaveState = 'saved' | 'dirty' | 'saving' | 'error'
const SAVE_DELAY_MS = 600

/** Rows saved before match ranges existed kept the match in `label`; lift it into `matchFrom`. */
function normalize(s: Schedule): Schedule {
  if (s.mode !== 'match') return s
  return { ...s, rows: s.rows.map((r) => (r.matchFrom === undefined && r.label ? { ...r, matchFrom: r.label, label: undefined } : r)) }
}

const scheduleName = (s: Schedule) => s.title || SCHEDULE_KIND_LABEL[s.kind]

interface ClashLine {
  key: string
  person: string
  here: string
  otherId: string
  other: string
  there: string
}

/**
 * One schedule's sheet: the builder for people who can edit, the read-only
 * sheet for everyone else. Both show the day-of markers (on now, up next,
 * no-shows); those are set on the Live board, never here. The page around it
 * (event, days, tabs) is SchedulePage.
 *
 * Edits live in a local draft and autosave shortly after each change, like a
 * spreadsheet. Status (draft/published) always comes from the server copy.
 * The same editor renders in the page and in full screen.
 */
export function ScheduleEditor({ event, schedule }: { event: TeamEvent; schedule: Schedule }) {
  const navigate = useNavigate()
  const { upsertSchedule, removeSchedule, publish, unpublish, discard, schedulesFor, liveFor } = useScheduling()
  const { currentSeason } = useSeasons()
  const { people } = usePeople()
  const { user, can } = useAuth()

  // A finished day is a record: only a coach can still change it.
  const phase = dayPhase(schedule.day)
  const archived = Boolean(currentSeason?.archived)
  const target = { dayDone: phase === 'done', archived }
  const canEdit = can('schedule.edit', target)
  const lockedForMe = !canEdit && can('schedule.edit')
  const hasPending = hasPendingChanges(schedule)
  const isPublished = schedule.status === 'published'
  const publishedRef = useRef(isPublished)
  useEffect(() => {
    publishedRef.current = isPublished
  }, [isPublished])

  const peopleRef = useRef(people)
  useEffect(() => {
    peopleRef.current = people
  }, [people])

  const [draft, setDraft] = useState<Schedule>(() => normalize(schedule))
  const draftRef = useRef(draft)
  useEffect(() => {
    draftRef.current = draft
  }, [draft])
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const versionRef = useRef(0)
  const savedVersionRef = useRef(0)
  const [pending, setPending] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  // The side panel shows one thing at a time, so a long list of checks never pushes the students down.
  const [sideTab, setSideTab] = useState<'students' | 'checks'>('students')
  const [editingGoing, setEditingGoing] = useState(false)
  // Click a cell, then click a name: the cell that a clicked name goes into.
  const [pickCell, setPickCell] = useState<{ rowId: string; colId: string } | null>(null)
  // In full screen, editors can flip to a large read-only "display" view.
  const [displayOnly, setDisplayOnly] = useState(false)

  const onChange = (fn: (s: Schedule) => Schedule) => {
    if (!canEdit) return
    setDraft(fn)
    versionRef.current += 1
    setPending(versionRef.current)
    setSaveState('dirty') // right away, so the indicator never claims "Saved" while an edit is waiting
  }

  // Debounced autosave. A newer edit while saving keeps the state "dirty".
  useEffect(() => {
    if (pending === 0) return
    setSaveState('dirty')
    const version = pending
    const t = setTimeout(async () => {
      setSaveState('saving')
      const wasPublished = publishedRef.current
      const saved = await upsertSchedule(draftRef.current)
      if (saved) savedVersionRef.current = Math.max(savedVersionRef.current, version)
      if (saved && wasPublished && saved.status === 'draft') {
        toast.warning(
          !scheduleCompleteness(saved).complete
            ? 'This schedule is no longer complete, so the change is not published. Students keep seeing the last complete version.'
            : findMisfits(saved, (id) => peopleRef.current.find((p) => p.id === id)).length > 0
              ? 'Someone on this schedule does not fit what their position now asks for, so the change is not published. Students keep seeing the published version.'
              : 'Saved as changes waiting for a coach. Students keep seeing the published version until a coach publishes yours.',
        )
      }
      if (versionRef.current === version) setSaveState(saved ? 'saved' : 'error')
    }, SAVE_DELAY_MS)
    return () => clearTimeout(t)
  }, [pending, upsertSchedule])

  // Leaving the editor with edits still waiting on the debounce: save them now.
  useEffect(
    () => () => {
      if (versionRef.current > savedVersionRef.current) void upsertSchedule(draftRef.current)
    },
    [upsertSchedule],
  )

  // When the saved copy changes elsewhere (another editor, attendance, polling) and there is
  // nothing unsaved here, follow it. Read-only viewers therefore always see the latest.
  useEffect(() => {
    if (versionRef.current === savedVersionRef.current) setDraft(normalize(schedule))
    // Only the server timestamp matters; `schedule` is a new object on every fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schedule.updatedAt])

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (saveState === 'dirty' || saveState === 'saving') e.preventDefault()
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [saveState])

  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const r of draft.rows) for (const pid of Object.values(r.assignments)) m.set(pid, (m.get(pid) ?? 0) + 1)
    return m
  }, [draft.rows])

  // Cross-reference against the event's other schedules (pit vs scouting, etc.).
  const others = schedulesFor(event.id).filter((s) => s.id !== schedule.id)
  const multiDay = event.startDate !== event.endDate
  const { clashMap, clashLines, uncomparable } = useMemo(() => {
    const { clashes, uncomparable } = findClashes(draft, others)
    const nameOf = (id: string) => {
      const p = people.find((x) => x.id === id)
      return p ? fullName(p) : 'Unknown'
    }
    const clashMap = new Map<string, string[]>()
    const clashLines: ClashLine[] = []
    for (const c of clashes) {
      const other = others.find((s) => s.id === c.otherScheduleId)
      const otherRow = other?.rows.find((r) => r.id === c.otherRowId)
      const row = draft.rows.find((r) => r.id === c.rowId)
      if (!other || !otherRow || !row) continue
      // Where they are in the other schedule: assigned to a position, or covering one as a replacement.
      const label = (colId?: string) => other.columns.find((col) => col.id === colId)?.label
      const assignedCol = Object.keys(otherRow.assignments).find((k) => otherRow.assignments[k] === c.personId && !otherRow.absences?.[k])
      const coveringCol = Object.keys(otherRow.absences ?? {}).find((k) => otherRow.absences?.[k]?.replacementId === c.personId)
      const position = assignedCol ? label(assignedCol) : coveringCol && label(coveringCol) ? `covering ${label(coveringCol)}` : undefined
      const there = `${describeRow(other.mode, otherRow)}${position ? ` (${position})` : ''}`
      const key = clashKey(c.rowId, c.personId)
      clashMap.set(key, [...(clashMap.get(key) ?? []), `${scheduleName(other)} · ${there}`])
      clashLines.push({ key: `${key}|${c.otherRowId}`, person: nameOf(c.personId), here: describeRow(draft.mode, row), otherId: other.id, other: scheduleName(other), there })
    }
    return { clashMap, clashLines, uncomparable }
    // `others` is a fresh array each render; its content only changes with the store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, JSON.stringify(others.map((s) => [s.id, s.updatedAt])), people, multiDay])

  // Workload across this day's schedules: more than the limit of shifts back to back. A warning, like clashes.
  const streakLines = useMemo(() => {
    const day = [draft, ...others.filter((s) => s.day === draft.day)]
    return findStreaks(day)
      .filter((st) => st.shifts.some((x) => x.scheduleId === draft.id))
      .map((st) => {
        const p = people.find((x) => x.id === st.personId)
        const where = st.shifts
          .map((x) => {
            const s = day.find((d) => d.id === x.scheduleId)
            const row = s?.rows.find((r) => r.id === x.rowId)
            return s && row ? `${s.id === draft.id ? '' : `${scheduleName(s)} `}${describeRow(s.mode, row)}` : ''
          })
          .join(', ')
        return { key: `${st.personId}|${st.shifts[0].rowId}`, person: p ? fullName(p) : 'Unknown', count: st.shifts.length, where }
      })
    // `others` is a fresh array each render; its content only changes with the store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, JSON.stringify(others.map((s) => [s.id, s.updatedAt])), people])

  const targetRow = pickCell ? draft.rows.find((r) => r.id === pickCell.rowId) : undefined
  const targetCol = pickCell ? draft.columns.find((c) => c.id === pickCell.colId) : undefined
  const targetLabel = targetRow && targetCol ? `${describeRow(draft.mode, targetRow)} · ${targetCol.label}` : undefined
  const assignToTarget = (personId: string) => {
    if (!pickCell || !targetLabel) return
    const person = people.find((p) => p.id === personId)
    const gap = person && requirementGap(person, targetCol?.requires)
    if (person && targetCol && gap) {
      toast.warning(`${fullName(person)} ${gap}, and ${targetCol.label} asks for ${requirementLabel(targetCol.requires)}.`)
      return
    }
    onChange((s) => ({ ...s, rows: s.rows.map((r) => (r.id === pickCell.rowId ? { ...r, assignments: { ...r.assignments, [pickCell.colId]: personId } } : r)) }))
    // Move on to the next empty cell, so a whole sheet can be filled by clicking names one after another.
    const cells = draft.rows.flatMap((r) => draft.columns.map((c) => ({ rowId: r.id, colId: c.id, empty: !r.assignments[c.id] })))
    const at = cells.findIndex((c) => c.rowId === pickCell.rowId && c.colId === pickCell.colId)
    const next = cells.slice(at + 1).find((c) => c.empty)
    setPickCell(next ? { rowId: next.rowId, colId: next.colId } : null)
  }

  // On the schedule, but not on the event's list of who is going (when a list was made).
  const notGoing = [...peopleInSchedule(draft)].filter((id) => !isGoing(event, id)).map((id) => people.find((p) => p.id === id)).filter(Boolean).map((p) => fullName(p!))
  const canEditGoing = can('event.editParticipants', { archived, dayDone: dayPhase(event.endDate) === 'done' })
  // The cell picker offers the same people as the list: those going, when there is a list.
  const pickFrom = hasParticipantList(event) ? people.filter((p) => isGoing(event, p.id)) : undefined

  // Students in a position that asks for another area or more experience. They cannot be placed that way,
  // so these were there before the position asked for it (or their area or level changed). Publishing waits for them.
  const misfits = findMisfits(draft, (id) => people.find((p) => p.id === id)).flatMap((m) => {
    const p = people.find((x) => x.id === m.personId)
    const r = draft.rows.find((x) => x.id === m.rowId)
    const c = draft.columns.find((x) => x.id === m.colId)
    return p && r && c ? [{ key: `${m.rowId}|${m.colId}`, person: fullName(p), gap: m.gap, where: `${describeRow(draft.mode, r)} · ${c.label}`, asks: requirementLabel(c.requires) }] : []
  })

  // People who left the team but are still assigned here.
  const inactive = [...peopleInSchedule(draft)].map((id) => people.find((p) => p.id === id)).filter((p) => p && !p.active).map((p) => fullName(p!))

  const filled = draft.rows.reduce((n, r) => n + Object.keys(r.assignments).length, 0)
  const total = draft.rows.length * draft.columns.length
  const rowConflicts = draft.rows.filter((r) => new Set(Object.values(r.assignments)).size !== Object.values(r.assignments).length).length
  const title = scheduleName(draft)
  // Publishing requires a complete schedule (the server enforces the same rule).
  const completeness = scheduleCompleteness(draft)
  const publishBlocked = !completeness.complete
    ? `Can't publish yet: ${completeness.reason?.toLowerCase()}`
    : misfits.length > 0
      ? `Can't publish yet: ${misfits.length} ${misfits.length === 1 ? 'person does' : 'people do'} not fit what their position asks for`
      : saveState !== 'saved'
        ? 'Wait for changes to finish saving'
        : undefined

  const onDelete = async () => {
    if (!confirm('Delete this schedule and everything in it?')) return
    if (await removeSchedule(schedule.id)) navigate(`/schedule/${event.id}?view=plan&day=${schedule.day}`)
  }

  const canPublish = can('schedule.publish', { archived })
  // The one main action. A published schedule has none: taking it back is in the menu.
  const publishButton = canPublish && !isPublished && (
    <Button size="sm" onClick={() => void publish(schedule.id)} disabled={Boolean(publishBlocked)} title={publishBlocked}>
      {hasPending ? 'Publish changes' : 'Publish'}
    </Button>
  )
  const moreItems: MenuItem[] = [
    { label: 'Full screen', onSelect: () => setFullscreen(true) },
    { label: 'Print or save as PDF', title: 'A clean copy to hand out or share', onSelect: () => window.print() },
    ...(can('schedule.viewDrafts') ? [{ label: 'No-show history', title: "The season's no-shows, per person", onSelect: () => navigate(`/schedule/${event.id}/history`) }] : []),
    ...(canPublish && isPublished ? [{ label: 'Unpublish', title: 'Hide this schedule from students', onSelect: () => void unpublish(schedule.id) }] : []),
    ...(can('schedule.delete', { archived }) ? [{ label: 'Delete', danger: true, onSelect: () => void onDelete() }] : []),
  ]

  // Things to look at before publishing live in the side panel's Checks tab, so the sheet stays at the top
  // of the page. The tab carries the count, and turns red for double-bookings.
  const issues = clashLines.length + streakLines.length + rowConflicts + inactive.length + notGoing.length + misfits.length
  const serious = clashLines.length + rowConflicts > 0
  const nothingToCheck = issues === 0 && isPublished && uncomparable.length === 0

  const lockNote = lockedForMe && (
    <p className="mb-3 rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-ink-muted">
      {archived ? 'This season is archived, so the schedule is read-only.' : 'This day is over, so the schedule is now a record. Only a coach can change it.'}
    </p>
  )

  const checks = (
    <section aria-label="Checks" data-checks className="max-h-[70vh] overflow-y-auto p-3 lg:max-h-[calc(100vh-14rem)] [&>*:last-child]:mb-0">
      {nothingToCheck && <p className="text-sm text-ink-muted">Nothing to check. This schedule is published and nobody is double-booked.</p>}
      {hasPending && canEdit && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning-ink">
          <p className="min-w-0 flex-1">
            <strong>Changes waiting for a coach.</strong> Students still see the version published
            {schedule.published?.publishedAt ? ` on ${formatDate(schedule.published.publishedAt.slice(0, 10))}` : ' earlier'}.{' '}
            {!completeness.complete
              ? `These changes can be published once the schedule is complete (${completeness.reason?.toLowerCase()}).`
              : can('schedule.publish', { archived })
                ? 'Publish to replace it.'
                : 'Ask a coach to publish them.'}
          </p>
          <Button variant="secondary" size="sm" onClick={() => confirm('Discard these changes and go back to the published version?') && void discard(schedule.id)} disabled={saveState !== 'saved'}>
            Discard changes
          </Button>
        </div>
      )}
      {inactive.length > 0 && canEdit && (
        <p className="mb-3 rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning-ink">
          {inactive.length === 1 ? `${inactive[0]} is inactive` : `${inactive.join(', ')} are inactive`} but still on this schedule. Replace them if they are not coming.
        </p>
      )}
      {notGoing.length > 0 && canEdit && (
        <p className="mb-3 rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning-ink" data-not-going>
          {notGoing.length === 1 ? `${notGoing[0]} is` : `${notGoing.join(', ')} are`} on this schedule but not on the list of who is going to this event.
        </p>
      )}
      {misfits.length > 0 && canEdit && (
        <details className="mb-3 rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning-ink" open={misfits.length <= 5} data-misfits>
          <summary className="cursor-pointer font-medium">
            {misfits.length} {misfits.length === 1 ? 'assignment does' : 'assignments do'} not fit what the position asks for. Replace them or change what it asks for; it can't be published until then.
          </summary>
          <ul className="mt-2 space-y-1">
            {misfits.map((m) => (
              <li key={m.key}>
                <span className="font-medium">{m.person}</span> {m.gap}. {m.where} asks for {m.asks}.
              </li>
            ))}
          </ul>
        </details>
      )}
      {streakLines.length > 0 && canEdit && (
        <details className="mb-3 rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning-ink" open={streakLines.length <= 5} data-workload>
          <summary className="cursor-pointer font-medium">
            {streakLines.length} {streakLines.length === 1 ? 'person has' : 'people have'} more than {MAX_SHIFTS_IN_A_ROW} shifts in a row without a break
          </summary>
          <ul className="mt-2 space-y-1">
            {streakLines.map((s) => (
              <li key={s.key}>
                <span className="font-medium">{s.person}</span>: {s.count} in a row ({s.where})
              </li>
            ))}
          </ul>
        </details>
      )}
      {!isPublished && !hasPending && canEdit && (
        <p className="mb-3 rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-sm text-warning-ink">
          Draft: students can't see this yet.{' '}
          {!completeness.complete
            ? `It can be published once it is complete (${completeness.reason?.toLowerCase()}). Fill every cell or remove positions that are not needed.`
            : misfits.length > 0
              ? 'It is complete, but it can be published only once everyone fits their position.'
              : can('schedule.publish')
              ? 'It is complete. Publish when it is ready.'
              : 'It is complete. Ask a coach to publish it.'}
        </p>
      )}
      {rowConflicts > 0 && canEdit && (
        <p className="mb-3 rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger-ink">
          {rowConflicts} row{rowConflicts === 1 ? ' has' : 's have'} the same person in two positions.
        </p>
      )}
      {clashLines.length > 0 && (
        <details className="mb-3 rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger-ink" open={clashLines.length <= 5}>
          <summary className="cursor-pointer font-medium">
            {clashLines.length} clash{clashLines.length === 1 ? '' : 'es'} with other schedules of this event
          </summary>
          <ul className="mt-2 space-y-1">
            {clashLines.map((c) => (
              <li key={c.key}>
                <span className="font-medium">{c.person}</span>: {c.here} here, and{' '}
                <Link to={`/schedule/${event.id}/${c.otherId}`} className="underline underline-offset-2">
                  {c.other}
                </Link>{' '}
                {c.there}
              </li>
            ))}
          </ul>
        </details>
      )}
      {uncomparable.length > 0 && (
        <p className="mb-3 text-xs text-ink-muted">
          Not cross-checked against {uncomparable.map(scheduleName).join(', ')}: {uncomparable.length === 1 ? 'it is' : 'they are'} organised{' '}
          {draft.mode === 'match' ? 'by time' : 'by match'} and this schedule is {draft.mode === 'match' ? 'by match' : 'by time'}, so the two can't be compared.
        </p>
      )}
    </section>
  )

  const liveNow = liveFor(schedule) // day-of markers come from the saved copy and the event's Live board
  const editable = canEdit && !(fullscreen && displayOnly)
  const body = (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <ScheduleGrid
        schedule={draft}
        people={people}
        pickFrom={pickFrom}
        target={pickCell}
        onTarget={setPickCell}
        canEdit={editable}
        currentUserId={user?.id}
        size={fullscreen && !editable ? 'lg' : 'md'}
        clashes={editable ? clashMap : undefined} // double-booking is planning info: not shown on read-only and display views
        live={{ currentRowId: liveNow.current?.id, nextRowId: liveNow.next?.id }}
        onChange={onChange}
      />
      {editable && (
        <aside className="w-full shrink-0 rounded-card border border-border bg-surface lg:sticky lg:top-0 lg:w-60" data-side-panel>
          <div role="tablist" aria-label="Side panel" className="flex border-b border-border">
            {(['students', 'checks'] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={sideTab === id}
                onClick={() => setSideTab(id)}
                className={cn(
                  '-mb-px flex h-10 flex-1 items-center justify-center gap-1.5 border-b-[3px] text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                  sideTab === id ? 'border-brand-600 font-semibold text-brand-ink' : 'border-transparent font-medium text-ink-muted hover:text-ink',
                )}
              >
                {id === 'students' ? 'Students' : 'Checks'}
                {id === 'checks' && issues > 0 && (
                  <span className={cn('rounded-full px-1.5 text-xs font-semibold', serious ? 'bg-danger-soft text-danger-ink' : 'bg-warning-soft text-warning-ink')}>{issues}</span>
                )}
              </button>
            ))}
          </div>
          {sideTab === 'students' ? <PeoplePanel people={people} counts={counts} event={event} onEditGoing={canEditGoing ? () => setEditingGoing(true) : undefined} targetLabel={targetLabel} targetRequires={targetCol?.requires} onPick={assignToTarget} /> : checks}
        </aside>
      )}
    </div>
  )

  if (fullscreen) {
    return (
      <FullscreenShell onClose={() => setFullscreen(false)}>
        <header className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
          <ProgramBadge program={event.program} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-xl font-semibold">
              {event.name} · {title}
            </h1>
            <p className="text-sm text-ink-muted">
              {SCHEDULE_KIND_LABEL[draft.kind]} · {formatShortDay(draft.day)}
              {event.location ? ` · ${event.location}` : ''} · {filled}/{total} filled
            </p>
          </div>
          {canEdit && <SaveIndicator state={saveState} />}
          <StatusBadge schedule={schedule} />
          {canEdit && (
            <Button variant="secondary" size="sm" onClick={() => setDisplayOnly((v) => !v)} title={displayOnly ? 'Back to editing' : 'Large read-only view for a display'}>
              {displayOnly ? 'Edit' : 'Display view'}
            </Button>
          )}
          {publishButton}
          {canPublish && isPublished && (
            <Button variant="secondary" size="sm" onClick={() => void unpublish(schedule.id)}>
              Unpublish
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => setFullscreen(false)} aria-label="Exit full screen">
            <XIcon className="h-5 w-5" />
          </Button>
        </header>
        <div className="flex-1 overflow-auto p-4">
          {!displayOnly && lockNote}
          {body}
        </div>
      </FullscreenShell>
    )
  }

  return (
    <>
      {/* On paper (or in a PDF) the schedule is this, and nothing else of the app. It always prints the saved copy. */}
      <PrintSheet event={event} schedule={schedule} people={people} />
      {editingGoing && <ParticipantsForm event={event} onClose={() => setEditingGoing(false)} />}
      <div className="print:hidden">
      {/* The sheet's own toolbar. The event, the day and the other schedules are on the page around it. */}
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        {/* The tab above already shows the name and the status; repeating them here was noise. */}
        <h2 className="sr-only">{title}</h2>
        <p className="min-w-0 text-sm text-ink-muted">
          {SCHEDULE_KIND_LABEL[draft.kind]} · {SCHEDULE_MODE_LABEL[draft.mode].toLowerCase()} · {filled}/{total} cells filled · {peopleInSchedule(draft).size} people
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {canEdit && <SaveIndicator state={saveState} />}
          {publishButton}
          <Menu items={moreItems} />
        </div>
      </div>

      {lockNote}
      {body}

      {/* The Live board is today only; a finished day's attendance is corrected here, by whoever still may. */}
      {phase === 'done' && can('schedule.markAttendance', target) && <AttendanceRecord schedule={schedule} />}

      {!canEdit && user && counts.has(user.id) && (
        <p className="mt-3 text-xs text-ink-muted">
          Your cells are highlighted. You have <Badge tone="brand">{counts.get(user.id)}</Badge> shift{counts.get(user.id) === 1 ? '' : 's'} in this schedule.
        </p>
      )}
      </div>
    </>
  )
}

/**
 * Full-window overlay that also asks the browser for real full screen.
 *
 * Leaving browser full screen (Esc, or a confirm dialog, which some browsers
 * treat as an exit) keeps the overlay open so in-progress editing is not
 * interrupted. Esc closes the overlay itself only when no field is focused.
 */
function FullscreenShell({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  // Latest onClose without re-running the effect: it must run once per open,
  // otherwise every re-render (each edit) would leave and re-request full screen.
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    ref.current?.requestFullscreen?.().catch(() => {
      /* not allowed (e.g. iOS Safari); the overlay alone still works */
    })
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.fullscreenElement) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
  }, [])

  return (
    <div ref={ref} className="fixed inset-0 z-50 flex flex-col bg-surface-muted text-ink">
      {children}
    </div>
  )
}

function SaveIndicator({ state }: { state: SaveState }) {
  const label: Record<SaveState, string> = { saved: 'Saved', dirty: 'Unsaved changes', saving: 'Saving…', error: 'Save failed' }
  return (
    <span className={cn('text-xs', state === 'error' ? 'text-danger' : state === 'saved' ? 'text-ink-muted' : 'text-warning-ink')} role="status">
      {label[state]}
    </span>
  )
}
