import type { ReactNode } from 'react'
import { cn } from './cn'

/**
 * A row of on/off chips for choosing several things at once (programs to
 * show, for example). Unlike ScopeButtons, any number can be on.
 */
export function ToggleChips<T extends string>({
  choices,
  value,
  onChange,
  label,
  size = 'md',
  className,
}: {
  choices: { id: T; label: ReactNode }[]
  value: T[]
  onChange: (next: T[]) => void
  label: string
  /** "sm" fits inside a column header of the schedule sheet. */
  size?: 'md' | 'sm'
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={cn('flex flex-wrap', size === 'sm' ? 'gap-1' : 'gap-1.5', className)}>
      {choices.map((c) => {
        const on = value.includes(c.id)
        return (
          <button
            key={c.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== c.id) : [...value, c.id])}
            className={cn(
              size === 'sm' ? 'h-6 px-2 text-[11px]' : 'h-8 px-3 text-xs',
              'rounded-full border font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
              on ? 'border-brand-600 bg-brand-600 text-white' : 'border-border bg-surface text-ink-muted hover:text-ink',
            )}
          >
            {c.label}
          </button>
        )
      })}
    </div>
  )
}
