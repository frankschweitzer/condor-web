import { useAuth } from '@/auth/auth-context'
import { AuthCard } from './auth-card'

/** Shown to a signed-in golfer, caddie, operator or profile-less account. */
export function NotClubAdmin({ email }: { email: string | null }) {
  const { signOut } = useAuth()
  return (
    <AuthCard eyebrow="Club sign-in" title="This account isn't a club admin">
      <p className="text-center text-sm text-brand-foreground/75">
        {email ? (
          <>
            You're signed in as <span className="text-brand-foreground">{email}</span>.{' '}
          </>
        ) : null}
        This app is for club caddie masters. Sign out and use your club's login.
      </p>
      <button
        type="button"
        onClick={() => void signOut()}
        className="mt-8 h-12 w-full rounded-2xl border border-gold text-gold transition-colors hover:bg-gold hover:text-brand"
      >
        Sign out
      </button>
    </AuthCard>
  )
}
