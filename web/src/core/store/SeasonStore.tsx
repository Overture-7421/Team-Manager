import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Season } from '@overture/shared'
import { apiCollection } from '../api/client'
import { useCollection, type LoadStatus } from './useCollection'

/**
 * Seasons plus the "current season" the whole app is scoped to. Modules read
 * `currentSeason` and file their records under `seasonId`.
 * Mounted after sign-in because the API requires an actor to list seasons.
 */
interface SeasonContextValue {
  seasons: Season[]
  status: LoadStatus
  error: string | null
  reload: () => Promise<void>
  currentSeason: Season | null
  setCurrentSeason: (id: string) => void
  upsertSeason: (s: Season) => Promise<Season | undefined>
  removeSeason: (id: string) => Promise<boolean>
}

const SeasonContext = createContext<SeasonContextValue | null>(null)
const seasonCollection = apiCollection<Season>('seasons')
const CURRENT_KEY = 'overture.tm.currentSeason'

export function SeasonProvider({ children }: { children: ReactNode }) {
  const { items, status, error, reload, upsert, remove } = useCollection(seasonCollection)
  const [currentId, setCurrentId] = useState<string | null>(() => localStorage.getItem(CURRENT_KEY))

  // Fall back to the newest non-archived season if nothing (valid) is selected.
  const currentSeason = useMemo(() => {
    const picked = items.find((s) => s.id === currentId)
    if (picked) return picked
    const open = items.filter((s) => !s.archived).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return open[0] ?? items[0] ?? null
  }, [items, currentId])

  const setCurrentSeason = useCallback((id: string) => {
    localStorage.setItem(CURRENT_KEY, id)
    setCurrentId(id)
  }, [])

  const value = useMemo<SeasonContextValue>(
    () => ({ seasons: items, status, error, reload, currentSeason, setCurrentSeason, upsertSeason: upsert, removeSeason: remove }),
    [items, status, error, reload, currentSeason, setCurrentSeason, upsert, remove],
  )
  return <SeasonContext.Provider value={value}>{children}</SeasonContext.Provider>
}

export function useSeasons() {
  const ctx = useContext(SeasonContext)
  if (!ctx) throw new Error('useSeasons must be used inside <SeasonProvider>')
  return ctx
}
