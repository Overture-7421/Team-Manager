import { useEffect, useRef, useState } from 'react'
import type { TeamEvent } from '@overture/shared'
import { formatDateRange, todayYmd } from '@/core/dates'
import { useEvents } from '@/core/store/EventStore'
import { ChevronDownIcon, ProgramBadge, cn } from '@/components/ui'

/**
 * The page title of anything that is about one event. It names the event and
 * is also how you change it: today's events first, then what is coming up,
 * then earlier ones. Picking one is a single click with nothing to go back from.
 */
export function EventSwitcher({ event, onPick }: { event: TeamEvent; onPick: (eventId: string) => void }) {
  const { events } = useEvents()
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

  const today = todayYmd()
  const groups: [string, TeamEvent[]][] = [
    ['Today', events.filter((e) => e.startDate <= today && today <= e.endDate)],
    ['Coming up', events.filter((e) => e.startDate > today)],
    ['Earlier', events.filter((e) => e.endDate < today).reverse()],
  ]
  const only = events.length <= 1

  return (
    <div ref={ref} className="relative">
      <h1 className="text-2xl font-semibold tracking-tight">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          disabled={only}
          aria-haspopup="true"
          aria-expanded={open}
          title={only ? undefined : 'Switch event'}
          className={cn(
            '-ml-2 flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
            !only && 'hover:bg-surface',
          )}
        >
          {event.name}
          {!only && <ChevronDownIcon className="h-5 w-5 text-ink-muted" />}
        </button>
      </h1>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 max-h-[70vh] w-[min(24rem,calc(100vw-2rem))] overflow-auto rounded-card border border-border bg-surface p-2 shadow-lg" data-event-switcher>
          {groups.map(
            ([title, list]) =>
              list.length > 0 && (
                <div key={title}>
                  <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{title}</p>
                  {list.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      data-event={e.name}
                      onClick={() => {
                        setOpen(false)
                        if (e.id !== event.id) onPick(e.id)
                      }}
                      className={cn(
                        'flex w-full items-start justify-between gap-2 rounded-lg border px-2 py-2 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500',
                        e.id === event.id ? 'border-brand-500 bg-brand-50' : 'border-transparent hover:bg-surface-muted',
                      )}
                    >
                      <span>
                        <span className="block text-sm font-semibold">{e.name}</span>
                        <span className="block text-xs text-ink-muted">
                          {formatDateRange(e.startDate, e.endDate)}
                          {e.location ? ` · ${e.location}` : ''}
                        </span>
                      </span>
                      <ProgramBadge program={e.program} />
                    </button>
                  ))}
                </div>
              ),
          )}
        </div>
      )}
    </div>
  )
}
