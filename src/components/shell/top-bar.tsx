import { Link } from '@tanstack/react-router'
import { useAuth } from '@/auth/auth-context'
import { CondorLogo } from './logo'
import { navItems } from './nav-items'

/** Green top bar (Figma "Header", node 18:324): logo, section nav, club name, email, sign out. */
export function TopBar({
  clubName,
  email,
}: {
  clubName: string | undefined
  email: string | null
}) {
  const { signOut } = useAuth()

  return (
    <header className="sticky top-0 z-10 bg-brand text-brand-foreground">
      <div className="flex h-14 items-center gap-7 px-6">
        <Link to="/roster" aria-label="Condor home" className="shrink-0">
          <CondorLogo />
        </Link>

        <nav aria-label="Sections" className="flex shrink-0 items-center gap-6">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="relative py-1 text-sm text-brand-foreground/85 transition-colors hover:text-brand-foreground"
              activeProps={{
                className:
                  'text-brand-foreground! after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:rounded-full after:bg-gold',
                'aria-current': 'page',
              }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex min-w-0 items-center gap-6 text-sm">
          <div className="flex min-w-0 flex-col items-end overflow-hidden leading-tight">
            <span className="max-w-full truncate" data-testid="club-name">
              {clubName ?? <span className="text-brand-foreground/60">…</span>}
            </span>
            {email && (
              <span
                className="max-w-full truncate text-xs text-brand-foreground/65"
                data-testid="user-email"
              >
                {email}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="shrink-0 underline underline-offset-4 hover:text-gold"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  )
}
