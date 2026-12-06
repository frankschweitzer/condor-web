import { createRoute } from '@tanstack/react-router'
import { RosterPage } from '@/pages/roster/roster-page'
import { appRoute } from './app'

/** WEB-2 owns this section: build it under src/pages/roster/. */
export const rosterRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/roster',
  component: RosterPage,
})
