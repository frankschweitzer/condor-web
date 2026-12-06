import { RouterProvider } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useAuth } from '@/auth/auth-context'
import { FullPageLoader } from '@/components/states'
import type { AppRouter } from '@/router'

/**
 * Waits for Firebase to restore the session, then renders the router with the
 * auth state as context. Every sign-in / sign-out re-runs the route guards.
 */
export function App({ router }: { router: AppRouter }) {
  const { state } = useAuth()

  useEffect(() => {
    if (state.status !== 'loading') void router.invalidate()
  }, [state, router])

  if (state.status === 'loading') return <FullPageLoader />
  return <RouterProvider router={router} context={{ auth: state }} />
}
