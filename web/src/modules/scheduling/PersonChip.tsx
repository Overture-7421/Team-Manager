import type { Person } from '@overture/shared'
import { fullName } from '@overture/shared'
import { GripIcon, XIcon, cn } from '@/components/ui'

interface Props {
  person: Person | undefined
  draggable?: boolean
  onDragStart?: (e: React.DragEvent) => void
  onRemove?: () => void
  onClick?: () => void
  /** "warn" = does not fit what the position asks for. "absent" = failed to attend (struck through). */
  tone?: 'default' | 'me' | 'conflict' | 'warn' | 'absent'
  /**
   * Fill the width of its container at a fixed height, with readable text.
   * Used in grid cells and the people panel so every name is the same size
   * and lines up; without it the chip is a small inline pill.
   */
  block?: boolean
  /** Larger text, for the display view. */
  large?: boolean
  /** Show the drag handle. Defaults to on for draggable chips; grid cells turn it off to leave room for the name. */
  grip?: boolean
  count?: number
  /** Hover text. Defaults to the person's name (and email when the viewer is allowed to see it). */
  title?: string
  className?: string
}

/** A person's name as a draggable chip, used in grid cells and the people panel. */
export function PersonChip({ person, draggable, onDragStart, onRemove, onClick, tone = 'default', block, large, grip = draggable, count, title, className }: Props) {
  const name = person ? fullName(person) : 'Unknown'
  return (
    <span
      draggable={draggable}
      onDragStart={onDragStart}
      onClick={onClick}
      title={title ?? (person?.email ? `${name} · ${person.email}` : name)}
      className={cn(
        'group relative items-center gap-1.5 rounded-md border font-medium select-none',
        block ? cn('flex w-full px-2.5', large ? 'h-11 text-base' : 'h-9 text-sm') : 'inline-flex max-w-full px-1.5 py-0.5 text-xs',
        tone === 'default' && 'border-border bg-surface text-ink',
        tone === 'me' && 'border-brand-500 bg-brand-50 text-brand-ink',
        tone === 'conflict' && 'border-danger-border bg-danger-soft text-danger-ink',
        tone === 'warn' && 'border-warning-border bg-warning-soft text-warning-ink',
        tone === 'absent' && 'border-warning-border bg-warning-soft text-warning-ink line-through',
        draggable && 'cursor-grab active:cursor-grabbing hover:border-brand-500',
        onClick && !draggable && 'cursor-pointer',
        className,
      )}
    >
      {grip && <GripIcon className="h-3.5 w-3.5 shrink-0 text-ink-muted" />}
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {count !== undefined && <span className="shrink-0 rounded bg-surface-muted px-1.5 text-xs text-ink-muted">{count}</span>}
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          aria-label={`Remove ${name}`}
          // Floats over the end of the name on hover, so it costs no width when idle.
          className="absolute right-1 top-1/2 -translate-y-1/2 rounded bg-surface p-0.5 text-ink-muted opacity-0 shadow-sm transition-opacity group-hover:opacity-100 hover:text-danger focus:opacity-100"
        >
          <XIcon className="h-3.5 w-3.5" />
        </button>
      )}
    </span>
  )
}
