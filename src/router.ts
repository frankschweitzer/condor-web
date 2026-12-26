import { createRouter, type RouterHistory } from '@tanstack/react-router'
import { activityRoute } from '@/routes/activity'
import { appRoute, indexRoute } from '@/routes/app'
import { membersRoute } from '@/routes/members'
import { rootRoute } from '@/routes/root'
import { rosterRoute } from '@/routes/roster'
import { settingsRoute } from '@/routes/settings'
import { signInRoute } from '@/routes/sign-in'

/**
 * Code-based route tree. One file per section in src/routes/; a new signed-in
 * page is a createRoute({ getParentRoute: () => appRoute, ... }) added to the
 * appRoute children below, plus an entry in src/components/shell/nav-items.ts.
 */
const routeTree = rootRoute.addChildren([
  signInRoute,
  appRoute.addChildren([indexRoute, rosterRoute, membersRoute, activityRoute, settingsRoute]),
])

export function createAppRouter(options: { history?: RouterHistory } = {}) {
  return createRouter({
    routeTree,
    history: options.history,
    // Set for real by <App> through <RouterProvider context>.
    context: { auth: { status: 'loading', user: null } },
    defaultPreload: 'intent',
    scrollRestoration: true,
  })
}

export type AppRouter = ReturnType<typeof createAppRouter>

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter
  }
}
