import { toast } from '@/core/toast'
import { useState, type FormEvent } from 'react'
import { PROGRAMS, PROGRAM_INFO, type Program, type ProgramSeasonDates, type Season } from '@overture/shared'
import { newId } from '@/core/ids'
import { useSeasons } from '@/core/store/SeasonStore'
import { Badge, Button, Card, Checkbox, EmptyState, Field, Input, Modal, PageBar, PlusIcon, ProgramBadge, Tabs } from '@/components/ui'

/**
 * Coach-only page. A season is the top-level grouping for all module data and
 * covers all programs, each with its own dates (FRC, FTC and FLL calendars differ).
 */
export function SeasonsPage() {
  const { seasons, currentSeason, setCurrentSeason, upsertSeason, removeSeason } = useSeasons()
  const [editing, setEditing] = useState<Season | 'new' | null>(null)

  const [tab, setTab] = useState<'current' | 'archived'>('current')
  const newestFirst = [...seasons].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const current = newestFirst.filter((s) => !s.archived)
  const archived = newestFirst.filter((s) => s.archived)
  const sorted = tab === 'current' ? current : archived

  const onDelete = (s: Season) => {
    if (seasons.length === 1) return void toast.warning('Keep at least one season.')
    if (confirm(`Delete "${s.name}"? Every event and schedule filed under it will be deleted too.`)) void removeSeason(s.id)
  }

  return (
    <>
      <PageBar
        title="Seasons"
        scope={<span className="text-sm text-ink-muted">Everything is filed under a season. Switch the active one from the sidebar.</span>}
        actions={
          <Button onClick={() => setEditing('new')}>
            <PlusIcon className="h-4 w-4" /> New season
          </Button>
        }
      />

      <Tabs
        label="Seasons"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'current', label: `Current (${current.length})` },
          { id: 'archived', label: `Archived (${archived.length})` },
        ]}
      />

      {sorted.length === 0 ? (
        <EmptyState
          title={tab === 'current' ? 'No current seasons' : 'No archived seasons'}
          description={tab === 'archived' ? 'Archive a finished season from its Edit dialog. It becomes read-only history.' : undefined}
        />
      ) : (
        <Card className="divide-y divide-border">
          {sorted.map((s) => (
            <div key={s.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{s.name}</p>
                  {s.id === currentSeason?.id && <Badge tone="brand">Active</Badge>}
                  {s.archived && <Badge>Archived</Badge>}
                </div>
                <dl className="mt-2 grid gap-1 text-xs text-ink-muted">
                  {PROGRAMS.filter((p) => s.programs[p]).map((p) => (
                    <div key={p} className="flex items-center gap-2">
                      <ProgramBadge program={p} />
                      <span>{formatRange(s.programs[p]!)}</span>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="flex gap-1">
                {s.id !== currentSeason?.id && (
                  <Button variant="secondary" size="sm" onClick={() => setCurrentSeason(s.id)}>
                    Make active
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => setEditing(s)}>
                  Edit
                </Button>
                <Button variant="ghost" size="sm" className="text-danger" onClick={() => onDelete(s)}>
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {editing && (
        <SeasonForm
          key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={(s) => void upsertSeason(s)}
        />
      )}
    </>
  )
}

function formatRange(d: ProgramSeasonDates) {
  if (!d.startDate && !d.endDate) return 'dates not set'
  return `${d.startDate ?? '…'} → ${d.endDate ?? 'ongoing'}`
}

type ProgramDraft = Record<Program, { included: boolean; startDate: string; endDate: string }>

function toProgramDraft(s?: Season): ProgramDraft {
  const draft = {} as ProgramDraft
  for (const p of PROGRAMS) {
    const d = s?.programs[p]
    // New seasons include every program by default.
    draft[p] = { included: s ? Boolean(d) : true, startDate: d?.startDate ?? '', endDate: d?.endDate ?? '' }
  }
  return draft
}

function SeasonForm({ initial, onClose, onSave }: { initial?: Season; onClose: () => void; onSave: (s: Season) => void }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [programs, setPrograms] = useState<ProgramDraft>(() => toProgramDraft(initial))
  const [archived, setArchived] = useState(initial?.archived ?? false)
  const [errors, setErrors] = useState<Partial<Record<'name' | 'programs' | Program, string>>>({})

  const setProgram = (p: Program, patch: Partial<ProgramDraft[Program]>) => setPrograms((d) => ({ ...d, [p]: { ...d[p], ...patch } }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const errs: typeof errors = {}
    if (!name.trim()) errs.name = 'Required'
    const included = PROGRAMS.filter((p) => programs[p].included)
    if (included.length === 0) errs.programs = 'Include at least one program'
    for (const p of included) {
      const { startDate, endDate } = programs[p]
      if (startDate && endDate && endDate < startDate) errs[p] = 'End date is before start date'
    }
    setErrors(errs)
    if (Object.keys(errs).length) return

    const seasonPrograms: Season['programs'] = {}
    for (const p of included) {
      seasonPrograms[p] = { startDate: programs[p].startDate || undefined, endDate: programs[p].endDate || undefined }
    }
    onSave({
      id: initial?.id ?? newId(),
      createdAt: initial?.createdAt ?? new Date().toISOString(),
      name: name.trim(),
      programs: seasonPrograms,
      archived,
    })
    onClose()
  }

  return (
    <Modal
      open
      title={initial ? 'Edit season' : 'New season'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="season-form">
            {initial ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="season-form" onSubmit={submit} className="grid gap-4">
        <Field label="Name" error={errors.name} hint='e.g. "2026–2027 Season" or "Summer 2026 off-season"'>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>

        <div>
          <span className="mb-1 block text-sm font-medium">Programs and dates</span>
          <p className="mb-2 text-xs text-ink-muted">Each program runs on its own calendar. Untick a program to leave it out of this season.</p>
          <div className="divide-y divide-border rounded-lg border border-border">
            {PROGRAMS.map((p) => {
              const d = programs[p]
              return (
                <div key={p} className="grid gap-2 p-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                  <Checkbox
                    label={
                      <span>
                        <span className="font-medium">{p}</span> <span className="text-ink-muted">· {PROGRAM_INFO[p].team}</span>
                      </span>
                    }
                    checked={d.included}
                    onChange={(e) => setProgram(p, { included: e.target.checked })}
                  />
                  <Field label="Start" className="sm:w-40">
                    <Input type="date" value={d.startDate} disabled={!d.included} onChange={(e) => setProgram(p, { startDate: e.target.value })} />
                  </Field>
                  <Field label="End" className="sm:w-40" error={errors[p]}>
                    <Input type="date" value={d.endDate} disabled={!d.included} onChange={(e) => setProgram(p, { endDate: e.target.value })} />
                  </Field>
                </div>
              )
            })}
          </div>
          {errors.programs && <span className="mt-1 block text-xs text-danger">{errors.programs}</span>}
        </div>

        <Checkbox label="Archived (read-only history)" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
      </form>
    </Modal>
  )
}
