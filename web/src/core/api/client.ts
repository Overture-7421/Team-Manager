/**
 * Thin fetch wrapper for the Team Manager API.
 *
 * Identity (pre-auth): the id of the roster member we act as is sent in the
 * `x-user-id` header. Replace `identityHeaders()` when real auth lands.
 */
import { toast } from '../toast'

export const CURRENT_USER_KEY = 'overture.tm.currentUser'

export class ApiError extends Error {
  status: number
  issues?: { path: string; message: string }[]
  constructor(status: number, message: string, issues?: ApiError['issues']) {
    super(message)
    this.status = status
    this.issues = issues
  }
}

function identityHeaders(): Record<string, string> {
  const id = localStorage.getItem(CURRENT_USER_KEY)
  return id ? { 'x-user-id': id } : {}
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init
  const res = await fetch(`/api${path}`, {
    ...rest,
    headers: {
      ...(json !== undefined ? { 'content-type': 'application/json' } : {}),
      ...identityHeaders(),
      ...(headers as Record<string, string> | undefined),
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  })

  if (!res.ok) {
    let message = res.statusText
    let issues: ApiError['issues']
    try {
      const body = (await res.json()) as { error?: string; issues?: ApiError['issues'] }
      message = body.error ?? message
      issues = body.issues
    } catch {
      /* non-JSON error body */
    }
    if (issues?.length) message += ': ' + issues.map((i) => `${i.path} ${i.message}`).join('; ')
    throw new ApiError(res.status, message, issues)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

/** Report a failed request to the user as an error toast. */
export function reportError(err: unknown) {
  toast.error(err instanceof Error ? err.message : String(err))
}

/** Async CRUD contract every store depends on. */
export interface Collection<T extends { id: string }> {
  list(): Promise<T[]>
  upsert(item: T): Promise<T>
  remove(id: string): Promise<void>
}

export function apiCollection<T extends { id: string }>(resource: string, query: Record<string, string | undefined> = {}): Collection<T> {
  const qs = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => Boolean(e[1]))).toString()
  const base = `/${resource}`
  return {
    list: () => api<T[]>(qs ? `${base}?${qs}` : base),
    upsert: (item) => api<T>(`${base}/${item.id}`, { method: 'PUT', json: item }),
    remove: (id) => api<void>(`${base}/${id}`, { method: 'DELETE' }),
  }
}
