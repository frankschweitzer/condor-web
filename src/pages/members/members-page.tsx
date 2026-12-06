import { PageHeader } from '@/components/page-header'
import { EmptyState } from '@/components/states'

/** Placeholder until WEB-6 (Members approval). */
export function MembersPage() {
  return (
    <>
      <PageHeader title="Members" />
      <EmptyState
        title="Members is coming soon"
        description="Golfers asking to join your club, and the members you've approved, will appear here."
      />
    </>
  )
}
