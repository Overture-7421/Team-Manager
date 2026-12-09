import { useCallback, useEffect, useState } from 'react'
import { reportError, type Collection } from '../api/client'

export type LoadStatus = 'loading' | 'ready' | 'error'

/**
 * React state synced to an async Collection. Loads on mount (and whenever the
 * collection instance changes), applies mutations after the server confirms
 * them, and routes failures to the app error banner.
 */
export function useCollection<T extends { id: string }>(collection: Collection<T>) {
  const [items, setItems] = useState<T[]>([])
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    // A refresh keeps already-loaded data on screen; only the first load shows a spinner.
    setStatus((prev) => (prev === 'ready' ? 'ready' : 'loading'))
    setError(null)
    try {
      setItems(await collection.list())
      setStatus('ready')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setStatus('error')
    }
  }, [collection])

  useEffect(() => {
    void reload()
  }, [reload])

  const upsert = useCallback(
    async (item: T): Promise<T | undefined> => {
      try {
        const saved = await collection.upsert(item)
        setItems((prev) => (prev.some((p) => p.id === saved.id) ? prev.map((p) => (p.id === saved.id ? saved : p)) : [...prev, saved]))
        return saved
      } catch (e) {
        reportError(e)
        return undefined
      }
    },
    [collection],
  )

  const remove = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        await collection.remove(id)
        setItems((prev) => prev.filter((p) => p.id !== id))
        return true
      } catch (e) {
        reportError(e)
        return false
      }
    },
    [collection],
  )

  /** Local-only adjustment (e.g. dropping children after a cascade delete). */
  const patchLocal = useCallback((fn: (prev: T[]) => T[]) => setItems(fn), [])

  return { items, status, error, reload, upsert, remove, patchLocal }
}
