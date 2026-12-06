import { PageHeader } from '@/components/page-header'
import { EmptyState } from '@/components/states'

/** Placeholder until WEB-5 (Activity: reassign, no-show). */
export function ActivityPage() {
  return (
    <>
      <PageHeader title="Activity" />
      <EmptyState
        title="Activity is coming soon"
        description="Bookings at your club, with reassign and no-show, will appear here."
      />
    </>
  )
}
