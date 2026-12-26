import { createRoute } from '@tanstack/react-router'
import { SettingsPage } from '@/pages/settings/settings-page'
import { appRoute } from './app'

export const settingsRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/settings',
  component: SettingsPage,
})
