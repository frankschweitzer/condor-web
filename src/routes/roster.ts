import { createRoute } from '@tanstack/react-router'
import { RosterRoute } from '@/pages/roster/roster-route'
import { appRoute } from './app'

export type RosterSearch = {
  /** The caddie whose profile panel is open (WEB-3), so a refresh reopens it. */
  caddie?: string
}

/** WEB-2 owns this section: build it under src/pages/roster/. */
export const rosterRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/roster',
  validateSearch: (search: Record<string, unknown>): RosterSearch =>
    typeof search.caddie === 'string' && search.caddie !== '' ? { caddie: search.caddie } : {},
  component: RosterRoute,
})
