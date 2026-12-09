import type { ReactNode } from 'react'
import { cn } from './cn'

/**
 * The page shape every screen follows (see context/conventions.md, "Page shape"):
 *
 *   PageBar   what you are looking at (a title, or a switcher) · scope · the main action
 *   Tabs      things of the same kind, side by side
 *   content   the thing itself, already open
 *
 * A page leaves out what it does not need, but never changes the order.
 */
export function PageBar({ title, scope, actions, className }: { title: ReactNode; scope?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-4 flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2', className)}>
      {typeof title === 'string' ? <h1 className="text-2xl font-semibold tracking-tight">{title}</h1> : title}
      {scope && <div className="flex flex-wrap items-center gap-2">{scope}</div>}
      {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

interface Choice<T extends string> {
  id: T
  label: ReactNode
  /** Tooltip, and why a disabled choice is disabled. */
  title?: string
  disabled?: boolean
}

/** Scope: a small set of mutually exclusive buttons, such as the days of an event. */
export function ScopeButtons<T extends string>({ choices, value, onChange, label }: { choices: Choice<T>[]; value: T; onChange: (id: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {choices.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={c.id === value}
          disabled={c.disabled}
          title={c.title}
          onClick={() => onChange(c.id)}
          className={cn(
            'h-9 rounded-lg border px-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
            c.id === value ? 'border-brand-600 bg-brand-600 text-white' : 'border-border bg-surface text-ink hover:bg-surface-muted',
            c.disabled && 'cursor-not-allowed opacity-50',
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  )
}

interface Tab<T extends string> extends Choice<T> {
  /** Small status shown after the label, e.g. a Draft badge. */
  badge?: ReactNode
}

/**
 * Tabs: siblings sit side by side, so moving between them is one click and
 * there is nothing to go "back" from. `trailing` is for the few things that
 * belong on the row but are not siblings (add one, a history view).
 */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
  trailing,
  className,
}: {
  tabs: Tab<T>[]
  /** The selected tab; undefined when none is (e.g. a board that replaces them). */
  value: T | undefined
  onChange: (id: T) => void
  label: string
  trailing?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-end gap-x-1 border-b border-border', className)}>
      <div role="tablist" aria-label={label} className="flex flex-wrap items-end gap-x-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === value}
            disabled={t.disabled}
            title={t.title}
            onClick={() => onChange(t.id)}
            className={cn(
              '-mb-px flex h-11 items-center gap-2 border-b-[3px] px-3 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
              t.id === value ? 'border-brand-600 font-semibold text-brand-ink' : 'border-transparent font-medium text-ink-muted hover:text-ink',
              t.disabled && 'cursor-not-allowed opacity-50',
            )}
          >
            {t.label}
            {t.badge}
          </button>
        ))}
      </div>
      {trailing && <div className="-mb-px ml-auto flex items-end gap-x-1">{trailing}</div>}
    </div>
  )
}
