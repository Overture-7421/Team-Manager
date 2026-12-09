import { Link } from 'react-router-dom'
import { SCHEDULE_KIND_LABEL, fullName, type Person } from '@overture/shared'
import { formatShortDay } from '@/core/dates'
import { useAuth } from '@/core/auth/AuthContext'
import { usePeople } from '@/core/store/PeopleStore'
import { useSeasons } from '@/core/store/SeasonStore'
import { useEvents } from '@/core/store/EventStore'
import { Badge, Card, EmptyState, RoleBadge } from '@/components/ui'
import { useScheduling } from './SchedulingStore'
import { describeRow } from './ScheduleGrid'

interface Miss {
  key: string
  eventId: string
  scheduleId: string
  /** "FRC Regional · Fri, Mar 12 · Pit schedule · Q5–Q8 · Driver" */
  where: string
  coveredBy?: string
}

/**
 * No-show history for the season (opened from a sheet's More menu), for mentors and coaches: who missed shifts,
 * how often, and who covered. Built from the attendance marks on the season's
 * schedules, so it needs no data of its own.
 */
export function AttendanceHistory() {
  const { can } = useAuth()
  const { people } = usePeople()
  const { currentSeason } = useSeasons()
  const { events } = useEvents()
  const { schedulesFor } = useScheduling()

  if (!can('schedule.viewDrafts')) return <EmptyState title="Not available" description="Attendance history is for mentors and coaches." />
  if (!currentSeason) return <EmptyState title="No season selected" description="A coach needs to create a season first." />

  const personById = new Map(people.map((p) => [p.id, p]))
  const nameOf = (id: string | undefined) => (id && personById.get(id) ? fullName(personById.get(id)!) : 'Unknown')

  const misses = new Map<string, Miss[]>()
  const covers = new Map<string, number>()
  for (const event of [...events].sort((a, b) => a.startDate.localeCompare(b.startDate))) {
    for (const s of schedulesFor(event.id)) {
      for (const row of s.rows) {
        for (const [colId, absence] of Object.entries(row.absences ?? {})) {
          const personId = row.assignments[colId]
          if (!personId) continue
          const position = s.columns.find((c) => c.id === colId)?.label ?? 'a position'
          const where = `${event.name} · ${formatShortDay(s.day)} · ${s.title || SCHEDULE_KIND_LABEL[s.kind]} · ${describeRow(s.mode, row)} · ${position}`
          misses.set(personId, [...(misses.get(personId) ?? []), { key: `${s.id}|${row.id}|${colId}`, eventId: event.id, scheduleId: s.id, where, coveredBy: absence.replacementId }])
          if (absence.replacementId) covers.set(absence.replacementId, (covers.get(absence.replacementId) ?? 0) + 1)
        }
      }
    }
  }

  const rows = [...new Set([...misses.keys(), ...covers.keys()])]
    .map((id) => ({ id, person: personById.get(id) as Person | undefined, missed: misses.get(id) ?? [], covered: covers.get(id) ?? 0 }))
    .sort((a, b) => b.missed.length - a.missed.length || b.covered - a.covered || nameOf(a.id).localeCompare(nameOf(b.id)))
  const total = rows.reduce((n, r) => n + r.missed.length, 0)

  return (
    <>
      <h2 className="text-lg font-semibold">No-show history</h2>
      <p className="mb-3 text-sm text-ink-muted" data-history>
        {currentSeason.name} · {total} no-show{total === 1 ? '' : 's'} recorded across every event. Visible to mentors and coaches only.
      </p>

      {rows.length === 0 ? (
        <EmptyState title="No no-shows this season" description="When someone is marked as a no-show on the Live board, it is counted here." />
      ) : (
        <Card>
          <ul className="divide-y divide-border">
            {rows.map((r) => (
              <li key={r.id} className="px-4 py-3" data-person={nameOf(r.id)}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{nameOf(r.id)}</span>
                  {r.person && <RoleBadge role={r.person.role} />}
                  {r.person && !r.person.active && <Badge>Inactive</Badge>}
                  <span className="ml-auto flex items-center gap-2">
                    {r.missed.length > 0 && (
                      <Badge tone="warning">
                        {r.missed.length} no-show{r.missed.length === 1 ? '' : 's'}
                      </Badge>
                    )}
                    {r.covered > 0 && (
                      <Badge tone="success">
                        covered {r.covered} shift{r.covered === 1 ? '' : 's'}
                      </Badge>
                    )}
                  </span>
                </div>
                {r.missed.length > 0 && (
                  <ul className="mt-2 space-y-1 text-sm text-ink-muted">
                    {r.missed.map((m) => (
                      <li key={m.key}>
                        <Link to={`/schedule/${m.eventId}/${m.scheduleId}`} className="hover:text-ink hover:underline">
                          {m.where}
                        </Link>
                        {' · '}
                        {m.coveredBy ? `covered by ${nameOf(m.coveredBy)}` : 'nobody covered'}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="mt-4 text-xs text-ink-muted">
        A no-show is marked on the Live board on the day. After the day, only a coach can correct it, from the schedule itself.
      </p>
    </>
  )
}
