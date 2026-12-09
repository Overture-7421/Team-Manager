import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { atLeast, fullName } from '@overture/shared'
import { useAuth } from '@/core/auth/AuthContext'
import { useSeasons } from '@/core/store/SeasonStore'
import { MODULES } from '@/modules'
import { Button, FlagIcon, FolderIcon, LogOutIcon, MenuIcon, RoleBadge, Select, ThemeToggle, UsersIcon, XIcon, cn } from '@/components/ui'

export function AppShell() {
  const { user, signOut, can } = useAuth()
  const { seasons, currentSeason, setCurrentSeason } = useSeasons()
  const [open, setOpen] = useState(false)
  if (!user) return null

  const visibleModules = MODULES.filter((m) => atLeast(user.role, m.minRole ?? 'student'))
  const showCore = can('core.view')

  const navClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
      isActive ? 'bg-brand-50 text-brand-ink' : 'text-ink-muted hover:bg-surface-muted hover:text-ink',
    )
  const sectionClass = 'px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-ink-muted'

  const seasonPicker = (
    <div className="px-3 pb-1">
      <label className="mb-1 block px-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Season</label>
      <Select value={currentSeason?.id ?? ''} onChange={(e) => setCurrentSeason(e.target.value)} className="h-9">
        {seasons.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
            {s.archived ? ' (archived)' : ''}
          </option>
        ))}
      </Select>
    </div>
  )

  const nav = (
    <nav className="flex flex-1 flex-col gap-1 p-3" onClick={() => setOpen(false)}>
      {/* Modules are what people use every day; core is setup, so it sits below. */}
      {visibleModules.length > 0 && <p className={sectionClass}>Modules</p>}
      {visibleModules.map((m) => (
        <NavLink key={m.id} to={`/${m.path}`} className={navClass}>
          <m.icon className="h-5 w-5" /> {m.name}
        </NavLink>
      ))}
      {showCore && (
        <>
          <p className={cn(sectionClass, visibleModules.length > 0 && 'pt-4')}>Core</p>
          <NavLink to="/roster" className={navClass}>
            <UsersIcon className="h-5 w-5" /> Roster
          </NavLink>
          <NavLink to="/events" className={navClass}>
            <FlagIcon className="h-5 w-5" /> Events
          </NavLink>
          {can('season.manage') && (
            <NavLink to="/seasons" className={navClass}>
              <FolderIcon className="h-5 w-5" /> Seasons
            </NavLink>
          )}
        </>
      )}
    </nav>
  )

  const footer = (
    <div className="border-t border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{fullName(user)}</p>
          <RoleBadge role={user.role} />
        </div>
        <div className="flex shrink-0 items-center">
          <ThemeToggle />
          <Button variant="ghost" size="sm" onClick={signOut} aria-label="Sign out">
          <LogOutIcon className="h-4 w-4" />
        </Button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="flex h-full print:block print:h-auto">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface md:flex print:!hidden">
        <Brand />
        {seasonPicker}
        {nav}
        {footer}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="flex w-64 flex-col bg-surface shadow-xl">
            <div className="flex items-center justify-between pr-2">
              <Brand />
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)} aria-label="Close menu">
                <XIcon className="h-5 w-5" />
              </Button>
            </div>
            {seasonPicker}
            {nav}
            {footer}
          </div>
          <div className="flex-1 bg-black/40" onClick={() => setOpen(false)} />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-border bg-surface px-4 py-2 md:hidden print:hidden">
          <Button variant="ghost" size="sm" onClick={() => setOpen(true)} aria-label="Open menu">
            <MenuIcon className="h-5 w-5" />
          </Button>
          <span className="font-semibold">Overture</span>
          <span className="ml-auto truncate text-xs text-ink-muted">{currentSeason?.name}</span>
        </header>
        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 print:overflow-visible print:p-0">
          <div className="mx-auto max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2 px-5 py-4">
      <div className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">O</div>
      <div className="leading-tight">
        <p className="font-semibold">Overture</p>
        <p className="text-xs text-ink-muted">Team Manager</p>
      </div>
    </div>
  )
}
