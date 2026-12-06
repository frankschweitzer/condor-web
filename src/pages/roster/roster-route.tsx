import { getRouteApi } from '@tanstack/react-router'
import { RosterPage } from './roster-page'

const route = getRouteApi('/app/roster')

/** /roster: keeps the open caddie profile in `?caddie=` so a refresh reopens it. */
export function RosterRoute() {
  const { caddie } = route.useSearch()
  const navigate = route.useNavigate()
  return (
    <RosterPage
      caddieId={caddie ?? null}
      onCaddieChange={(id) => {
        void navigate({ search: id ? { caddie: id } : {} })
      }}
    />
  )
}
