import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from './cn'

export interface MenuItem {
  label: ReactNode
  onSelect: () => void
  /** Destructive actions are tinted and sit apart from the rest. */
  danger?: boolean
  disabled?: boolean
  title?: string
}

/**
 * A "more" menu: the place for a page's secondary actions, so the page shows
 * one main button instead of a row of them. Closes on choosing, on Escape and
 * on a click outside.
 */
export function Menu({ label = 'More', items, className }: { label?: ReactNode; items: MenuItem[]; className?: string }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (items.length === 0) return null
  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-ink hover:bg-surface-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
      >
        {label}
        <span aria-hidden="true" className="text-ink-muted">
          ⋯
        </span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-30 mt-1 min-w-44 rounded-card border border-border bg-surface p-1 shadow-lg">
          {items.map((item, i) => (
            <button
              key={i}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              title={item.title}
              onClick={() => {
                setOpen(false)
                item.onSelect()
              }}
              className={cn(
                'flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                item.danger ? 'mt-1 border-t border-border pt-2 text-danger hover:bg-danger-soft' : 'text-ink hover:bg-surface-muted',
                item.disabled && 'cursor-not-allowed opacity-50',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
