import { createRoute, redirect } from '@tanstack/react-router'
import { SignInPage } from '@/pages/sign-in-page'
import { safeRedirect } from './context'
import { rootRoute } from './root'

export const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/sign-in',
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: safeRedirect(search.redirect),
  }),
  beforeLoad: ({ context, search }) => {
    // Already signed in (or just signed in): go where they were headed.
    // Re-checked here: the router keeps the raw value next to the validated one.
    if (context.auth.status === 'signedIn') {
      throw redirect({ href: safeRedirect(search.redirect) ?? '/' })
    }
  },
  component: SignInPage,
})
