import { createContext, useContext, useMemo, type ReactNode } from 'react'
import type { Person } from '@overture/shared'
import { apiCollection } from '../api/client'
import { useCollection, type LoadStatus } from './useCollection'

interface PeopleContextValue {
  people: Person[]
  status: LoadStatus
  error: string | null
  reload: () => Promise<void>
  getPerson: (id: string) => Person | undefined
  upsertPerson: (p: Person) => Promise<Person | undefined>
  removePerson: (id: string) => Promise<boolean>
}

const PeopleContext = createContext<PeopleContextValue | null>(null)
const peopleCollection = apiCollection<Person>('people')

export function PeopleProvider({ children }: { children: ReactNode }) {
  const { items, status, error, reload, upsert, remove } = useCollection(peopleCollection)
  const value = useMemo<PeopleContextValue>(
    () => ({
      people: items,
      status,
      error,
      reload,
      getPerson: (id) => items.find((p) => p.id === id),
      upsertPerson: upsert,
      removePerson: remove,
    }),
    [items, status, error, reload, upsert, remove],
  )
  return <PeopleContext.Provider value={value}>{children}</PeopleContext.Provider>
}

export function usePeople() {
  const ctx = useContext(PeopleContext)
  if (!ctx) throw new Error('usePeople must be used inside <PeopleProvider>')
  return ctx
}
