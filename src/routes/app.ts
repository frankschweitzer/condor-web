import { createRoute, redirect } from '@tanstack/react-router'
import { AppLayout } from '@/components/shell/app-layout'
import { rootRoute } from './root'

/**
 * Pathless layout for every signed-in page: the auth guard (here) and the club
 * check + top bar (AppLayout). Section routes use `getParentRoute: () => appRoute`.
 */
export const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'app',
  beforeLoad: ({ context, location }) => {
    if (context.auth.status !== 'signedIn') {
      throw redirect({
        to: '/sign-in',
        search: location.href === '/' ? {} : { redirect: location.href },
      })
    }
  },
  component: AppLayout,
})

export const indexRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/roster' })
  },
})
