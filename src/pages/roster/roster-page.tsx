import { PageHeader } from '@/components/page-header'
import { EmptyState } from '@/components/states'

/** Placeholder until WEB-2 (Roster). */
export function RosterPage() {
  return (
    <>
      <PageHeader title="Roster" />
      <EmptyState
        title="Roster is coming soon"
        description="Your club's caddies, their visibility to members and removal requests will appear here."
      />
    </>
  )
}
