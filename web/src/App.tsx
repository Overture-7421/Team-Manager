import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { atLeast } from '@overture/shared'
import { PeopleProvider, usePeople } from '@/core/store/PeopleStore'
import { SeasonProvider, useSeasons } from '@/core/store/SeasonStore'
import { EventProvider } from '@/core/store/EventStore'
import { AuthProvider, useAuth } from '@/core/auth/AuthContext'
import { MODULES } from '@/modules'
import { AppShell } from '@/layout/AppShell'
import { RosterPage } from '@/features/roster/RosterPage'
import { SeasonsPage } from '@/features/seasons/SeasonsPage'
import { EventsPage } from '@/features/events/EventsPage'
import { SignInPage } from '@/features/auth/SignInPage'
import { EmptyState, ErrorScreen, LoadingScreen } from '@/components/ui'

/** Waits for the roster (needed by sign-in and auth) before rendering anything. */
function PeopleGate() {
  const { status, error, reload } = usePeople()
  if (status === 'loading') return <LoadingScreen label="Connecting…" />
  if (status === 'error') return <ErrorScreen message={`${error}. Is the API running? (npm run dev)`} onRetry={() => void reload()} />
  return (
    <AuthProvider>
      <Routed />
    </AuthProvider>
  )
}

function Routed() {
  const { user } = useAuth()
  if (!user) return <SignInPage />
  // Seasons need an actor, so the provider mounts only once signed in.
  return (
    <SeasonProvider>
      <SeasonGate />
    </SeasonProvider>
  )
}

function SeasonGate() {
  const { status, error, reload } = useSeasons()
  const { user, can } = useAuth()
  if (status === 'loading') return <LoadingScreen />
  if (status === 'error') return <ErrorScreen message={error ?? 'Unknown error'} onRetry={() => void reload()} />

  const modules = MODULES.filter((m) => atLeast(user!.role, m.minRole ?? 'student'))
  // Everyone lands on the first module (Game Day): what matters today. Core is setup, a click away.
  const home = modules[0] ? `/${modules[0].path}` : can('core.view') ? '/roster' : '/nothing'
  const guard = (allowed: boolean, page: React.ReactNode) => (allowed ? page : <Navigate to={home} replace />)

  return (
    <EventProvider>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to={home} replace />} />
          <Route path="roster" element={guard(can('roster.view'), <RosterPage />)} />
          <Route path="events" element={guard(can('event.view'), <EventsPage />)} />
          <Route path="seasons" element={guard(can('season.manage'), <SeasonsPage />)} />
          {modules.map((m) => (
            <Route key={m.id} path={`${m.path}/*`} element={<m.page />} />
          ))}
          <Route path="nothing" element={<EmptyState title="Nothing to show yet" description="No modules are available for your role." />} />
          <Route path="*" element={<Navigate to={home} replace />} />
        </Route>
      </Routes>
    </EventProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <PeopleProvider>
        <PeopleGate />
      </PeopleProvider>
    </BrowserRouter>
  )
}
