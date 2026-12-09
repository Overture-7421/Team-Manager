import { useSyncExternalStore } from 'react'

/**
 * Light / dark theme.
 *
 * The preference ("light", "dark" or "system") is stored per browser. The
 * resolved theme is written to <html data-theme="...">, which switches the
 * design tokens in index.css. index.html applies it before first paint.
 */
export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

const KEY = 'overture.tm.theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function readPreference(): ThemePreference {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

let preference: ThemePreference = readPreference()

function resolve(pref: ThemePreference): ResolvedTheme {
  return pref === 'system' ? (media.matches ? 'dark' : 'light') : pref
}

function apply() {
  document.documentElement.dataset.theme = resolve(preference)
  listeners.forEach((l) => l())
}

export function setThemePreference(next: ThemePreference) {
  preference = next
  try {
    if (next === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, next)
  } catch {
    /* storage unavailable: the choice still applies for this session */
  }
  apply()
}

// Follow the OS while on "system", and stay in sync across tabs.
media.addEventListener('change', () => preference === 'system' && apply())
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return
  preference = readPreference()
  apply()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme() {
  const pref = useSyncExternalStore(subscribe, () => preference)
  const resolved = useSyncExternalStore(subscribe, () => resolve(preference))
  return { preference: pref, resolved, setPreference: setThemePreference }
}
