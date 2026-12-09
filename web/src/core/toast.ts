import { useSyncExternalStore } from 'react'

/**
 * App-wide toasts for things that just happened: errors, warnings, confirmations.
 *
 *   toast.error('Could not save')      toast.warning('...')
 *   toast.success('Published')         toast.info('...')
 *
 * Callable from anywhere (components, stores, the API client). Rendered by
 * <Toaster /> in components/ui. Use toasts for events; keep ongoing state
 * (e.g. "this schedule is a draft") as inline notices on the page.
 */
export type ToastKind = 'error' | 'warning' | 'success' | 'info'

export interface Toast {
  id: number
  kind: ToastKind
  message: string
}

const DURATION_MS: Record<ToastKind, number> = { error: 9000, warning: 7000, success: 4000, info: 5000 }
const MAX_VISIBLE = 5

let toasts: Toast[] = []
let nextId = 1
const listeners = new Set<() => void>()
const timers = new Map<number, ReturnType<typeof setTimeout>>()

function emit() {
  listeners.forEach((l) => l())
}

export function dismissToast(id: number) {
  clearTimeout(timers.get(id))
  timers.delete(id)
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

function push(kind: ToastKind, message: string) {
  // The same message twice in a row (e.g. a retry failing again) just restarts its timer.
  const existing = toasts.find((t) => t.kind === kind && t.message === message)
  const id = existing?.id ?? nextId++
  if (!existing) {
    toasts = [...toasts, { id, kind, message }].slice(-MAX_VISIBLE)
    emit()
  }
  clearTimeout(timers.get(id))
  timers.set(
    id,
    setTimeout(() => dismissToast(id), DURATION_MS[kind]),
  )
  return id
}

export const toast = {
  error: (message: string) => push('error', message),
  warning: (message: string) => push('warning', message),
  success: (message: string) => push('success', message),
  info: (message: string) => push('info', message),
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useToasts() {
  return useSyncExternalStore(subscribe, () => toasts)
}
