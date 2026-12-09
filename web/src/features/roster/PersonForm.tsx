import { useState, type FormEvent } from 'react'
import { AREAS, AREA_LABEL, EXPERIENCE_LEVELS, PROGRAMS, PROGRAM_INFO, ROLES, ROLE_LABEL, type Area, type ExperienceLevel, type Person, type Program, type Role } from '@overture/shared'
import { newId } from '@/core/ids'
import { useAuth } from '@/core/auth/AuthContext'
import { Button, Checkbox, Field, Input, Modal, Select } from '@/components/ui'

interface PersonFormProps {
  initial?: Person
  onClose: () => void
  onSave: (p: Person) => void
}

interface Draft {
  firstName: string
  lastName: string
  email: string
  role: Role
  programs: Program[]
  area: Area | ''
  level: ExperienceLevel | ''
  active: boolean
}

function toDraft(p?: Person): Draft {
  return {
    firstName: p?.firstName ?? '',
    lastName: p?.lastName ?? '',
    email: p?.email ?? '',
    role: p?.role ?? 'student',
    programs: p?.programs ?? [],
    area: p?.area ?? '',
    level: p?.level ?? '',
    active: p?.active ?? true,
  }
}

export function PersonForm({ initial, onClose, onSave }: PersonFormProps) {
  const { can, user } = useAuth()
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial))
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>({})

  const canChangeRole = can('roster.changeRole')
  // Mentors may only assign programs they belong to.
  const allowedPrograms = user?.role === 'coach' ? PROGRAMS : (user?.programs ?? [])
  const isStudent = draft.role === 'student'

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }))

  const toggleProgram = (p: Program) =>
    set('programs', draft.programs.includes(p) ? draft.programs.filter((x) => x !== p) : [...draft.programs, p])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const errs: typeof errors = {}
    if (!draft.firstName.trim()) errs.firstName = 'Required'
    if (!draft.lastName.trim()) errs.lastName = 'Required'
    if (!/^\S+@\S+\.\S+$/.test(draft.email)) errs.email = 'Enter a valid email'
    if (draft.programs.length === 0) errs.programs = 'Pick at least one program'
    if (isStudent && !draft.area) errs.area = 'Students need an area'
    setErrors(errs)
    if (Object.keys(errs).length) return

    onSave({
      id: initial?.id ?? newId(),
      createdAt: initial?.createdAt ?? new Date().toISOString(),
      firstName: draft.firstName.trim(),
      lastName: draft.lastName.trim(),
      email: draft.email.trim().toLowerCase(),
      role: draft.role,
      programs: draft.programs,
      area: draft.area || undefined,
      level: isStudent && draft.level ? draft.level : undefined,
      active: draft.active,
    })
    onClose()
  }

  return (
    <Modal
      open
      title={initial ? 'Edit person' : 'Add person'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="person-form">
            {initial ? 'Save changes' : 'Add to roster'}
          </Button>
        </>
      }
    >
      <form id="person-form" onSubmit={submit} className="grid gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" error={errors.firstName}>
            <Input value={draft.firstName} onChange={(e) => set('firstName', e.target.value)} autoFocus />
          </Field>
          <Field label="Last name" error={errors.lastName}>
            <Input value={draft.lastName} onChange={(e) => set('lastName', e.target.value)} />
          </Field>
        </div>

        <Field label="Email" error={errors.email}>
          <Input type="email" value={draft.email} onChange={(e) => set('email', e.target.value)} />
        </Field>

        <Field label="Role" hint={canChangeRole ? undefined : 'Only coaches can change roles'}>
          <Select value={draft.role} onChange={(e) => set('role', e.target.value as Role)} disabled={!canChangeRole}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </Select>
        </Field>

        <div>
          <span className="mb-1 block text-sm font-medium">Programs</span>
          <div className="flex flex-wrap gap-4">
            {PROGRAMS.map((p) => (
              <Checkbox
                key={p}
                label={`${p} · ${PROGRAM_INFO[p].team}`}
                checked={draft.programs.includes(p)}
                disabled={!allowedPrograms.includes(p)}
                onChange={() => toggleProgram(p)}
              />
            ))}
          </div>
          {errors.programs && <span className="mt-1 block text-xs text-danger">{errors.programs}</span>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label={isStudent ? 'Area' : 'Area (optional)'} error={errors.area}>
            <Select value={draft.area} onChange={(e) => set('area', e.target.value as Area | '')}>
              <option value="">{isStudent ? 'Choose an area…' : 'None'}</option>
              {AREAS.map((a) => (
                <option key={a} value={a}>
                  {AREA_LABEL[a]}
                </option>
              ))}
            </Select>
          </Field>
          {isStudent && (
            <Field label="Experience level" hint="1 is new to the team, 3 is the most experienced">
              <Select value={draft.level} onChange={(e) => set('level', e.target.value ? (Number(e.target.value) as ExperienceLevel) : '')}>
                <option value="">Not set</option>
                {EXPERIENCE_LEVELS.map((n) => (
                  <option key={n} value={n}>
                    Level {n}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>

        <Checkbox label="Active member" checked={draft.active} onChange={(e) => set('active', e.target.checked)} />
      </form>
    </Modal>
  )
}
