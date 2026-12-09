import { toast } from '@/core/toast'
import { useMemo, useState } from 'react'
import { AREAS, AREA_LABEL, PROGRAMS, ROLES, ROLE_LABEL, fullName, type Area, type Person, type Program, type Role } from '@overture/shared'
import { usePeople } from '@/core/store/PeopleStore'
import { useAuth } from '@/core/auth/AuthContext'
import { AreaBadge, Button, Card, EmptyState, Input, PageBar, PlusIcon, Tabs, ProgramBadge, RoleBadge, Select, cn } from '@/components/ui'
import { PersonForm } from './PersonForm'

type ProgramFilter = Program | 'all'
type RoleFilter = Role | 'all'
type AreaFilter = Area | 'all'

export function RosterPage() {
  const { people, upsertPerson, removePerson } = usePeople()
  const { can, user } = useAuth()
  const [query, setQuery] = useState('')
  const [program, setProgram] = useState<ProgramFilter>('all')
  const [role, setRole] = useState<RoleFilter>('all')
  const [area, setArea] = useState<AreaFilter>('all')
  const [showInactive, setShowInactive] = useState(false)
  const [editing, setEditing] = useState<Person | 'new' | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return people
      .filter((p) => showInactive || p.active)
      .filter((p) => program === 'all' || p.programs.includes(program))
      .filter((p) => role === 'all' || p.role === role)
      .filter((p) => area === 'all' || p.area === area)
      .filter((p) => !q || fullName(p).toLowerCase().includes(q) || p.email.toLowerCase().includes(q))
      .sort((a, b) => roleOrder(a.role) - roleOrder(b.role) || a.lastName.localeCompare(b.lastName))
  }, [people, query, program, role, area, showInactive])

  const counts = useMemo(() => {
    const active = people.filter((p) => p.active)
    return {
      total: active.length,
      byRole: ROLES.map((r) => [r, active.filter((p) => p.role === r).length] as const),
    }
  }, [people])

  const onDelete = (p: Person) => {
    if (p.id === user?.id) return void toast.warning("You can't remove yourself.")
    if (confirm(`Remove ${fullName(p)} from the roster? This cannot be undone.`)) void removePerson(p.id)
  }

  return (
    <>
      <PageBar
        title="Roster"
        scope={<span className="text-sm text-ink-muted">{`${counts.total} active · ${counts.byRole.map(([r, n]) => `${n} ${ROLE_LABEL[r].toLowerCase()}${n === 1 ? '' : 's'}`).join(' · ')}`}</span>}
        actions={
          can('roster.create') && (
            <Button onClick={() => setEditing('new')}>
              <PlusIcon className="h-4 w-4" /> Add person
            </Button>
          )
        }
      />

      {/* Programs are the roster's tabs: the same list, one click apart. */}
      <Tabs
        label="Program"
        value={program}
        onChange={setProgram}
        tabs={[{ id: 'all' as ProgramFilter, label: 'Everyone' }, ...PROGRAMS.map((p) => ({ id: p as ProgramFilter, label: p }))]}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Search name or email…" value={query} onChange={(e) => setQuery(e.target.value)} className="sm:max-w-xs" />
        <Select value={role} onChange={(e) => setRole(e.target.value as RoleFilter)} className="!w-auto">
          <option value="all">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}s
            </option>
          ))}
        </Select>
        <Select value={area} onChange={(e) => setArea(e.target.value as AreaFilter)} className="!w-auto">
          <option value="all">All areas</option>
          {AREAS.map((a) => (
            <option key={a} value={a}>
              {AREA_LABEL[a]}
            </option>
          ))}
        </Select>
        <Button variant={showInactive ? 'secondary' : 'ghost'} onClick={() => setShowInactive((v) => !v)}>
          {showInactive ? 'Hide inactive' : 'Show inactive'}
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No people match" description="Try clearing a filter, or add someone to the roster." />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-surface-muted text-left text-xs uppercase tracking-wide text-ink-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Role</th>
                <th className="hidden px-4 py-2 font-medium md:table-cell">Programs</th>
                <th className="hidden px-4 py-2 font-medium lg:table-cell">Area</th>
                <th className="hidden px-4 py-2 font-medium lg:table-cell">Level</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((p) => {
                const editable = can('roster.edit', { programs: p.programs, role: p.role })
                return (
                  <tr key={p.id} className={cn(!p.active && 'opacity-50')}>
                    <td className="px-4 py-3">
                      <div className="font-medium">
                        {fullName(p)}
                        {p.id === user?.id && <span className="ml-2 text-xs text-ink-muted">(you)</span>}
                      </div>
                      <div className="text-xs text-ink-muted">{p.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <RoleBadge role={p.role} />
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      <div className="flex flex-wrap gap-1">
                        {p.programs.map((pr) => (
                          <ProgramBadge key={pr} program={pr} />
                        ))}
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 lg:table-cell">{p.area ? <AreaBadge area={p.area} /> : <span className="text-ink-muted">—</span>}</td>
                    <td className="hidden px-4 py-3 text-ink-muted lg:table-cell">{p.level ?? '—'}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {editable && (
                        <Button variant="ghost" size="sm" onClick={() => setEditing(p)}>
                          Edit
                        </Button>
                      )}
                      {can('roster.delete') && (
                        <Button variant="ghost" size="sm" className="text-danger" onClick={() => onDelete(p)}>
                          Remove
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      )}

      {editing && (
        <PersonForm
          key={editing === 'new' ? 'new' : editing.id}
          initial={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={(p) => void upsertPerson(p)}
        />
      )}
    </>
  )
}

function roleOrder(r: Role) {
  return r === 'coach' ? 0 : r === 'mentor' ? 1 : 2
}
