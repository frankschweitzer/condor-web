import { useMyClub } from '@/api/session'
import { PageHeader } from '@/components/page-header'
import { ErrorState, LoadingState } from '@/components/states'
import { TeeTimesSection } from './tee-times-section'

/** WEB-8: club settings. */
export function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <SettingsSections />
    </>
  )
}

function SettingsSections() {
  const club = useMyClub()

  if (club.isPending) return <LoadingState label="Loading settings…" />
  // A failed background refetch keeps the form: only a first load without data is an error.
  if (!club.data)
    return (
      <ErrorState
        title="Couldn't load settings"
        error={club.error}
        onRetry={() => void club.refetch()}
      />
    )
  return <TeeTimesSection club={club.data} />
}
