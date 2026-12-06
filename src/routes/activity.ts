import { createRoute } from '@tanstack/react-router'
import { ActivityPage } from '@/pages/activity/activity-page'
import { appRoute } from './app'

/** WEB-5 owns this section: build it under src/pages/activity/. */
export const activityRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/activity',
  component: ActivityPage,
})
