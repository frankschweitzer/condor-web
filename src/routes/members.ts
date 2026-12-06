import { createRoute } from '@tanstack/react-router'
import { MembersPage } from '@/pages/members/members-page'
import { appRoute } from './app'

/** WEB-6 owns this section: build it under src/pages/members/. */
export const membersRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/members',
  component: MembersPage,
})
