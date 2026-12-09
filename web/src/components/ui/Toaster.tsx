import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { dismissToast, useToasts, type ToastKind } from '@/core/toast'
import { cn } from './cn'
import { XIcon } from './icons'

const styles: Record<ToastKind, string> = {
  error: 'border-danger-border bg-danger-soft text-danger-ink',
  warning: 'border-warning-border bg-warning-soft text-warning-ink',
  success: 'border-success-border bg-success-soft text-success-ink',
  info: 'border-info-border bg-info-soft text-info-ink',
}

const label: Record<ToastKind, string> = { error: 'Error', warning: 'Warning', success: 'Done', info: 'Note' }

/**
 * Renders the toast stack, bottom-right. Mounted once at the app root.
 *
 * It portals into the browser's full-screen element when there is one,
 * because in real full screen only that element's subtree is visible.
 */
export function Toaster() {
  const toasts = useToasts()
  const [host, setHost] = useState<Element>(() => document.fullscreenElement ?? document.body)

  useEffect(() => {
    const sync = () => setHost(document.fullscreenElement ?? document.body)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-end gap-2 p-4 print:hidden" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.kind === 'error' ? 'alert' : 'status'}
          className={cn('pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg border px-3 py-2 text-sm shadow-lg', styles[t.kind])}
        >
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{label[t.kind]}</p>
            <p className="break-words">{t.message}</p>
          </div>
          <button type="button" onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="rounded p-0.5 opacity-70 hover:opacity-100">
            <XIcon className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>,
    host,
  )
}
