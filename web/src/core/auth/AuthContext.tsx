import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { can, type Action, type ActionTarget, type Person } from '@overture/shared'
import { usePeople } from '../store/PeopleStore'
import { CURRENT_USER_KEY } from '../api/client'

/**
 * Auth is intentionally minimal for now: the current user is a Person from the
 * roster, remembered in localStorage and sent to the API as `x-user-id`.
 * Replace `signIn` with a real identity provider later; everything else reads
 * `user` and `can()`. The server enforces the same `can()` rules.
 */
interface AuthContextValue {
  user: Person | null
  signIn: (personId: string) => void
  signOut: () => void
  can: (action: Action, target?: ActionTarget) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { people, reload } = usePeople()
  const [userId, setUserId] = useState<string | null>(() => localStorage.getItem(CURRENT_USER_KEY))

  const user = useMemo(() => people.find((p) => p.id === userId && p.active) ?? null, [people, userId])

  const signIn = useCallback((id: string) => {
    localStorage.setItem(CURRENT_USER_KEY, id)
    setUserId(id)
  }, [])
  const signOut = useCallback(() => {
    localStorage.removeItem(CURRENT_USER_KEY)
    setUserId(null)
    void reload() // drop role-specific detail from the cached roster
  }, [reload])

  const value = useMemo<AuthContextValue>(
    () => ({ user, signIn, signOut, can: (a, t) => can(user, a, t) }),
    [user, signIn, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
