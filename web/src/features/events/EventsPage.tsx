import { useState } from 'react'
import { PROGRAMS, dayPhase, hasParticipantList, type Program, type TeamEvent } from '@overture/shared'
import { useAuth } from '@/core/auth/AuthContext'
import { useSeasons } from '@/core/store/SeasonStore'
import { useEvents } from '@/core/store/EventStore'
import { formatDateRange, todayYmd } from '@/core/dates'
import { Button, Card, EmptyState, PageBar, PinIcon, PlusIcon, ProgramBadge, ScopeButtons, Tabs } from '@/components/ui'
import { EventForm } from './EventForm'
import { ParticipantsForm } from './ParticipantsForm'

/**
 * Core events page: the season's events, upcoming and past, each filed under a program.
 * Coaches manage them here; modules (Scheduling, later others) attach data to them.
 */
export function EventsPage() {
  const { currentSeason } = useSeasons()
  const { events, upsertEvent, removeEvent } = useEvents()
  const { can } = useAuth()
  const [editing, setEditing] = useState<TeamEvent | { program: Program } | null>(null)
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming')
  const [choosingFor, setChoosingFor] = useState<TeamEvent | null>(null)
  const [program, setProgram] = useState<Program | 'all'>('all')

  if (!currentSeason) return <EmptyState title="No season selected" description="A coach needs to create a season first." />

  const seasonPrograms = PROGRAMS.filter((p) => currentSeason.programs[p])
  const manage = can('event.manage', { archived: currentSeason.archived }) // an archived season is read-only
  const today = todayYmd()
  // Program is the page's scope: the same lists, narrowed to one category.
  const inScope = events.filter((e) => program === 'all' || e.program === program)
  const upcoming = inScope.filter((e) => e.endDate >= today)
  const past = inScope.filter((e) => e.endDate < today).reverse() // most recent first
  const list = tab === 'upcoming' ? upcoming : past

  const onDelete = (e: TeamEvent) => {
    if (confirm(`Delete "${e.name}"? Everything attached to it (schedules, etc.) will be deleted too.`)) void removeEvent(e.id)
  }

  return (
    <>
      <PageBar
        title="Events"
        scope={
          <ScopeButtons
            label="Program"
            value={program}
            onChange={setProgram}
            choices={[{ id: 'all' as const, label: 'All' }, ...seasonPrograms.map((p) => ({ id: p, label: p }))]}
          />
        }
        actions={
          manage && (
            <Button onClick={() => setEditing({ program: program === 'all' ? (seasonPrograms[0] ?? 'FRC') : program })}>
              <PlusIcon className="h-4 w-4" /> New event
            </Button>
          )
        }
      />

      <Tabs
        label="When"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'upcoming', label: `Upcoming (${upcoming.length})` },
          { id: 'past', label: `Past (${past.length})` },
        ]}
      />

      {currentSeason.archived && (
        <p className="mb-4 rounded-lg border border-border bg-surface-muted px-3 py-2 text-sm text-ink-muted">This season is archived, so its events are read-only.</p>
      )}

      {list.length === 0 ? (
        <EmptyState
          title={tab === 'upcoming' ? 'No upcoming events' : 'No past events'}
          description={tab === 'upcoming' && manage ? 'Add a competition, scrimmage or outing. Schedules and Game Day info are attached to events.' : undefined}
        />
      ) : (
        <Card className="divide-y divide-border">
          {list.map((e) => (
            <div key={e.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3" data-event={e.name}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{e.name}</p>
                  <ProgramBadge program={e.program} />
                </div>
                <p className="text-sm text-ink-muted">{formatDateRange(e.startDate, e.endDate)}</p>
                {e.location && (
                  <p className="inline-flex items-center gap-1 text-sm text-ink-muted">
                    <PinIcon className="h-4 w-4" /> {e.location}
                  </p>
                )}
                {e.notes && <p className="mt-1 whitespace-pre-line text-sm">{e.notes}</p>}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1">
                {/* Mentors can do this too, unlike the rest of the event. */}
                {can('event.editParticipants', { archived: currentSeason.archived, dayDone: dayPhase(e.endDate) === 'done' }) ? (
                  <Button variant="secondary" size="sm" onClick={() => setChoosingFor(e)} title="Choose who is going to this event">
                    {hasParticipantList(e) ? `${e.participants!.length} going` : 'Who is going?'}
                  </Button>
                ) : (
                  hasParticipantList(e) && <span className="px-2 text-sm text-ink-muted">{e.participants!.length} going</span>
                )}
              {manage && (
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(e)}>
                    Edit
                  </Button>
                  <Button variant="ghost" size="sm" className="text-danger" onClick={() => onDelete(e)}>
                    Delete
                  </Button>
                </div>
              )}
              </div>
            </div>
          ))}
        </Card>
      )}

      {choosingFor && <ParticipantsForm key={choosingFor.id} event={choosingFor} onClose={() => setChoosingFor(null)} />}

      {editing && (
        <EventForm
          key={'id' in editing ? editing.id : `new-${editing.program}`}
          initial={'id' in editing ? editing : undefined}
          defaultProgram={'id' in editing ? undefined : editing.program}
          onClose={() => setEditing(null)}
          onSave={(e) => void upsertEvent(e)}
        />
      )}
    </>
  )
}
