import { Outlet } from '@tanstack/react-router'
import { useMe, useMyClub } from '@/api/session'
import { useAuth } from '@/auth/auth-context'
import { ErrorState, FullPageLoader } from '@/components/states'
import { NotClubAdmin } from './not-club-admin'
import { TopBar } from './top-bar'

/**
 * Layout for signed-in pages. The route guard has already checked there is a
 * Firebase session; this checks it's a club login (GET /me has a club profile)
 * before showing the shell.
 */
export function AppLayout() {
  const { state } = useAuth()
  const signedIn = state.status === 'signedIn'
  const me = useMe(signedIn)
  const club = useMyClub(signedIn && Boolean(me.data?.club))

  // Signing out: the guard redirects on the next render; don't refetch meanwhile.
  if (!signedIn || me.isPending) return <FullPageLoader />
  if (me.isError) {
    return (
      <ErrorState
        className="min-h-svh"
        title="Couldn't load your account"
        error={me.error}
        onRetry={() => void me.refetch()}
      />
    )
  }
  if (!me.data.club) return <NotClubAdmin email={me.data.user.email ?? state.user.email} />

  return (
    <div className="flex min-h-svh flex-col">
      <TopBar
        clubName={club.data?.name ?? me.data.club.name}
        email={me.data.user.email ?? state.user.email}
      />
      <main className="flex-1 px-6 py-6">
        <Outlet />
      </main>
    </div>
  )
}
