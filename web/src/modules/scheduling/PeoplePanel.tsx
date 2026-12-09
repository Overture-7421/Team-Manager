import { useMemo, useState } from 'react'
import { AREAS, AREA_LABEL, PROGRAMS, ROLE_LABEL, defaultProgramsFor, fullName, hasParticipantList, isGoing, requirementGap, requirementLabel, type Area, type Person, type PositionRequirement, type Program, type TeamEvent } from '@overture/shared'
import { Checkbox, ChevronDownIcon, Input, Select, ToggleChips, cn } from '@/components/ui'
import { PersonChip } from './PersonChip'
import { setDragPayload } from './dnd'

interface Props {
  people: Person[]
  /** personId -> how many cells they fill in this schedule. */
  counts: Map<string, number>
  /** The event being scheduled: decides the starting programs and who is going. */
  event: TeamEvent
  /** Open the "who is going" dialog. Omitted for people who may not edit it. */
  onEditGoing?: () => void
  /** The cell that was clicked on the sheet, e.g. "Q1 · Pit 2". While set, clicking a name puts it there. */
  targetLabel?: string
  /** What that cell's position asks for. People who do not fit cannot be placed there: they drop to the end of each group and are faded. */
  targetRequires?: PositionRequirement
  onPick?: (personId: string) => void
}

/**
 * The people you can put on the sheet: drag a name into any cell.
 *
 * Who is listed, narrowest first:
 *   - the event's list of who is going, when one was made (it can be switched off);
 *   - the programs that go together: FRC and FTC, or FLL on its own (any mix can be chosen);
 *   - students only, unless "Show mentors & coaches" is ticked.
 *
 * Two ways to place someone: drag a name into a cell, or click a cell and
 * then click a name (quicker on a long list, and it works on a tablet).
 *
 * The filters are folded behind one line that says what is applied, so the
 * names start near the top of the panel.
 *
 * The list is split so nobody is overlooked: people who are not on this
 * schedule yet come first, then the ones already on it (fewest shifts first).
 * It scrolls inside the panel, so it never runs off the page.
 */
export function PeoplePanel({ people, counts, event, onEditGoing, targetLabel, targetRequires, onPick }: Props) {
  const [query, setQuery] = useState('')
  const [programs, setPrograms] = useState<Program[]>(() => defaultProgramsFor(event.program))
  const [area, setArea] = useState<Area | 'all'>('all')
  const [showStaff, setShowStaff] = useState(false)
  const [everyone, setEveryone] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const listed = hasParticipantList(event)

  const { unused, used } = useMemo(() => {
    const q = query.trim().toLowerCase()
    const byName = (a: Person, b: Person) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName)
    const list = people
      .filter((p) => p.active)
      .filter((p) => everyone || isGoing(event, p.id))
      .filter((p) => showStaff || p.role === 'student')
      .filter((p) => programs.length === 0 || p.programs.some((x) => programs.includes(x)))
      .filter((p) => area === 'all' || p.area === area)
      .filter((p) => !q || fullName(p).toLowerCase().includes(q))
    const n = (p: Person) => counts.get(p.id) ?? 0
    return {
      unused: list.filter((p) => n(p) === 0).sort(byName),
      used: list.filter((p) => n(p) > 0).sort((a, b) => n(a) - n(b) || byName(a, b)),
    }
  }, [people, query, programs, area, counts, showStaff, everyone, event])

  // What the folded filters are doing, in a few words.
  const summary = [
    programs.length === 0 || programs.length === PROGRAMS.length ? 'all programs' : programs.join(', '),
    area === 'all' ? null : AREA_LABEL[area],
    showStaff ? 'with mentors & coaches' : 'students',
    listed && everyone ? 'including not going' : null,
  ]
    .filter(Boolean)
    .join(' · ')

  const gapOf = (p: Person) => (targetLabel ? requirementGap(p, targetRequires) : undefined)
  // People who fit the clicked position come first; nobody is hidden.
  const fitFirst = (list: Person[]) => (targetLabel && targetRequires ? [...list.filter((p) => !gapOf(p)), ...list.filter((p) => gapOf(p))] : list)

  const row = (p: Person) => (
    <li key={p.id} data-misfit={gapOf(p) ? true : undefined}>
      <PersonChip
        person={p}
        block
        className={gapOf(p) ? 'opacity-50' : undefined}
        draggable
        onDragStart={(e) => setDragPayload(e, { personId: p.id })}
        onClick={targetLabel && onPick ? () => onPick(p.id) : undefined}
        count={counts.get(p.id) ?? 0}
        title={`${fullName(p)} · ${p.role !== 'student' ? `${ROLE_LABEL[p.role]} · ` : ''}${p.programs.join('/')}${p.area ? ` · ${AREA_LABEL[p.area]}` : ''}${p.level ? ` · Level ${p.level}` : ''}${gapOf(p) ? `\nDoes not fit: ${p.firstName} ${gapOf(p)}` : ''}`}
      />
    </li>
  )

  return (
    <div data-people-panel>
      <div className="border-b border-border p-3">
        {/* Who is going to the event comes first: it is the biggest cut of the list. */}
        <p className="mb-2 text-xs text-ink-muted" data-going-note>
          {listed ? (
            <>
              <strong className="font-semibold text-ink">{event.participants!.length} going</strong> to this event.{' '}
            </>
          ) : (
            'No list of who is going yet. '
          )}
          {onEditGoing && (
            <button type="button" onClick={onEditGoing} className="font-medium text-brand-ink underline underline-offset-2">
              {listed ? 'Edit list' : 'Choose who is going'}
            </button>
          )}
        </p>
        <Input placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} className="h-9" aria-label="Search people" />
        {/* One line says what is applied; the controls open on click, so the names start higher. */}
        <button
          type="button"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((v) => !v)}
          data-filters
          className="mt-2 flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-xs text-ink-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <span className="min-w-0 truncate">
            <span className="font-semibold text-ink">Showing</span> {summary}
          </span>
          <ChevronDownIcon className={cn('h-4 w-4 shrink-0 transition-transform', filtersOpen && 'rotate-180')} />
        </button>
        {filtersOpen && (
          <div className="mt-2 grid gap-2">
            <ToggleChips label="Programs" value={programs} onChange={setPrograms} choices={PROGRAMS.map((p) => ({ id: p, label: p }))} />
            <Select value={area} onChange={(e) => setArea(e.target.value as Area | 'all')} className="h-9 px-2 text-xs" aria-label="Area">
              <option value="all">Any area</option>
              {AREAS.map((a) => (
                <option key={a} value={a}>
                  {AREA_LABEL[a]}
                </option>
              ))}
            </Select>
            <Checkbox label="Show mentors & coaches" checked={showStaff} onChange={(e) => setShowStaff(e.target.checked)} className="text-xs" />
            {listed && <Checkbox label="Include people who are not going" checked={everyone} onChange={(e) => setEveryone(e.target.checked)} className="text-xs" />}
          </div>
        )}
      </div>
      {targetLabel && (
        <p className="border-b border-brand-500 bg-brand-50 px-3 py-2 text-xs text-brand-ink" data-pick-hint>
          Click a name to put it in <strong>{targetLabel}</strong>.
          {targetRequires && <span className="mt-0.5 block" data-pick-asks>Asks for {requirementLabel(targetRequires)}. Faded names do not fit and can't be placed there.</span>}
        </p>
      )}
      {/* Scrolls inside the panel: a long roster never pushes anything off the page. */}
      <div className="max-h-[50vh] overflow-y-auto p-2 lg:max-h-[calc(100vh-19rem)] lg:min-h-40">
        <Group title="Not on this schedule yet" count={unused.length}>
          {fitFirst(unused).map(row)}
        </Group>
        <Group title="Already on" count={used.length}>
          {fitFirst(used).map(row)}
        </Group>
        {unused.length + used.length === 0 && <p className="p-3 text-center text-sm text-ink-muted">No one matches. Try another program, or include people who are not going.</p>}
      </div>
    </div>
  )
}

function Group({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  if (count === 0) return null
  return (
    <section className="mb-3 last:mb-0" data-group={title}>
      <h4 className="mb-1 flex items-center justify-between px-1 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
        {title}
        <span className="rounded-full bg-surface-muted px-1.5">{count}</span>
      </h4>
      <ul className="space-y-1">{children}</ul>
    </section>
  )
}
