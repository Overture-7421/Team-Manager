import type { ReactNode } from 'react'
import { AREA_LABEL, PROGRAM_INFO, ROLE_LABEL, type Area, type Program, type Role } from '@overture/shared'
import { cn } from './cn'

type Tone = 'neutral' | 'brand' | 'frc' | 'ftc' | 'fll' | 'success' | 'warning'

const tones: Record<Tone, string> = {
  neutral: 'bg-neutral-soft text-neutral-ink',
  brand: 'bg-brand-100 text-brand-ink',
  frc: 'bg-frc/10 text-frc',
  ftc: 'bg-ftc/10 text-ftc',
  fll: 'bg-fll/10 text-fll',
  success: 'bg-success-soft text-success-ink',
  warning: 'bg-warning-soft text-warning-ink',
}

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium', tones[tone], className)}>
      {children}
    </span>
  )
}

const programTone: Record<Program, Tone> = { FRC: 'frc', FTC: 'ftc', FLL: 'fll' }

export function ProgramBadge({ program }: { program: Program }) {
  return (
    <Badge tone={programTone[program]} className="uppercase tracking-wide">
      {PROGRAM_INFO[program].label}
    </Badge>
  )
}

const roleTone: Record<Role, Tone> = { coach: 'brand', mentor: 'success', student: 'neutral' }

export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={roleTone[role]}>{ROLE_LABEL[role]}</Badge>
}

export function AreaBadge({ area }: { area: Area }) {
  return <Badge className="bg-info-soft text-info-ink">{AREA_LABEL[area]}</Badge>
}
