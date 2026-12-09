import { fullName } from '@overture/shared'
import { useAuth } from '@/core/auth/AuthContext'
import { usePeople } from '@/core/store/PeopleStore'
import { Card, CardBody, ProgramBadge, RoleBadge, ThemeToggle } from '@/components/ui'

/**
 * Placeholder sign-in: pick who you are from the roster.
 * This is for development until a real identity provider is wired in.
 * Signing in reloads the roster so the API can return the right level of detail for the role.
 */
export function SignInPage() {
  const { people, reload } = usePeople()
  const { signIn } = useAuth()
  const active = people.filter((p) => p.active)

  const pick = (id: string) => {
    signIn(id)
    void reload()
  }

  return (
    <div className="relative flex min-h-full items-center justify-center p-6">
      <div className="absolute right-4 top-4">
        <ThemeToggle showLabel />
      </div>
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl bg-brand-600 text-lg font-bold text-white">O</div>
          <h1 className="text-xl font-semibold">Overture Team Manager</h1>
          <p className="mt-1 text-sm text-ink-muted">FRC 7421 · FTC 23619 · FLL</p>
        </div>
        <Card>
          <CardBody className="p-2">
            <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">Sign in as</p>
            <ul className="divide-y divide-border">
              {active.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => pick(p.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-surface-muted"
                  >
                    <p className="text-sm font-medium">{fullName(p)}</p>
                    <div className="flex items-center gap-1">
                      {p.programs.map((pr) => (
                        <ProgramBadge key={pr} program={pr} />
                      ))}
                      <RoleBadge role={p.role} />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
        <p className="mt-4 text-center text-xs text-ink-muted">Development sign-in. Real authentication comes later.</p>
      </div>
    </div>
  )
}
