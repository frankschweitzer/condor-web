/**
 * Top-bar sections, in order. Events is a later add-on (hidden in V1): add
 * `{ to: '/events', label: 'Events' }` here with its route when it ships.
 */
export const navItems = [
  { to: '/roster', label: 'Roster' },
  { to: '/members', label: 'Members' },
  { to: '/activity', label: 'Activity' },
  { to: '/settings', label: 'Settings' },
] as const
