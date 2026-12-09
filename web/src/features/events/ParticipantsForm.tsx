import { useMemo, useState, type FormEvent } from 'react'
import { PROGRAMS, ROLE_LABEL, defaultProgramsFor, fullName, type Person, type Program, type TeamEvent } from '@overture/shared'
import { usePeople } from '@/core/store/PeopleStore'
import { useEvents } from '@/core/store/EventStore'
import { useSeasons } from '@/core/store/SeasonStore'
import { Button, Checkbox, Input, Modal, ToggleChips } from '@/components/ui'

/**
 * Who is going to an event. Not everyone travels to an away event or is free
 * for a local one, so this list narrows who is offered when its schedules are
 * built. It starts from the programs that usually go together: FRC and FTC
 * for an FRC or FTC event, FLL for an FLL event.
 */
export function ParticipantsForm({ event, onClose }: { event: TeamEvent; onClose: () => void }) {
  const { people } = usePeople()
  const { saveParticipants } = useEvents()
  const { currentSeason } = useSeasons()
  const seasonPrograms = PROGRAMS.filter((p) => !currentSeason || currentSeason.programs[p])

  const [going, setGoing] = useState<Set<string>>(() => new Set(event.participants ?? []))
  const [programs, setPrograms] = useState<Program[]>(() => defaultProgramsFor(event.program).filter((p) => seasonPrograms.includes(p)))
  const [showStaff, setShowStaff] = useState(false)
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return people
      .filter((p) => p.active || going.has(p.id))
      .filter((p) => showStaff || p.role === 'student')
      .filter((p) => programs.length === 0 || p.programs.some((x) => programs.includes(x)))
      .filter((p) => !q || fullName(p).toLowerCase().includes(q))
      .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName))
    // \`going\` only matters for keeping inactive people who are already on the list visible.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people, showStaff, programs, query])

  const set = (ids: string[], on: boolean) =>
    setGoing((prev) => {
      const next = new Set(prev)
      for (const id of ids) (on ? next.add(id) : next.delete(id))
      return next
    })
  const shownIds = shown.map((p) => p.id)
  const allShownOn = shownIds.length > 0 && shownIds.every((id) => going.has(id))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const saved = await saveParticipants(event.id, [...going])
    setSaving(false)
    if (saved) onClose()
  }

  const meta = (p: Person) => `${p.role !== 'student' ? `${ROLE_LABEL[p.role]} · ` : ''}${p.programs.join('/')}`

  return (
    <Modal
      open
      title={`Who is going · ${event.name}`}
      onClose={onClose}
      footer={
        <>
          <span className="mr-auto text-sm text-ink-muted" data-going-count>
            {going.size === 0 ? 'No list: everyone is offered' : `${going.size} going`}
          </span>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="participants-form" disabled={saving}>
            Save
          </Button>
        </>
      }
    >
      <form id="participants-form" onSubmit={submit} className="grid gap-3">
        <p className="text-xs text-ink-muted">
          Tick the people who are going. Only they are offered when you build this event's schedules. Leave everyone unticked to offer the whole roster.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleChips label="Programs shown" value={programs} onChange={setPrograms} choices={seasonPrograms.map((p) => ({ id: p, label: p }))} />
          <Input placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} className="h-8 min-w-0 flex-1" aria-label="Search people" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Checkbox label="Show mentors & coaches" checked={showStaff} onChange={(e) => setShowStaff(e.target.checked)} className="text-xs" />
          <Button variant="ghost" size="sm" onClick={() => set(shownIds, !allShownOn)} disabled={shownIds.length === 0}>
            {allShownOn ? `Untick these ${shownIds.length}` : `Tick these ${shownIds.length}`}
          </Button>
        </div>
        <ul className="max-h-[45vh] divide-y divide-border overflow-y-auto rounded-lg border border-border" data-participant-list>
          {shown.map((p) => (
            <li key={p.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-surface-muted">
                <input type="checkbox" checked={going.has(p.id)} onChange={(e) => set([p.id], e.target.checked)} className="h-4 w-4 accent-brand-600" />
                <span className="font-medium">{fullName(p)}</span>
                <span className="ml-auto text-xs text-ink-muted">
                  {meta(p)}
                  {p.active ? '' : ' · inactive'}
                </span>
              </label>
            </li>
          ))}
          {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-muted">No one matches.</li>}
        </ul>
      </form>
    </Modal>
  )
}
