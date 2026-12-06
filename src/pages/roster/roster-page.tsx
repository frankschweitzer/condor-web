import { useState } from 'react'
import { PageHeader } from '@/components/page-header'
import { ErrorState, LoadingState } from '@/components/states'
import { ApplicationsTable } from './applications-table'
import { useAffiliations, useUpdateAffiliation, type Affiliation } from './affiliations'
import { CaddieProfilePanel } from './caddie-profile-panel'
import { RosterTable } from './roster-table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui'

type Tab = 'roster' | 'applications'

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}

/**
 * WEB-2: the club's caddies. Roster = approved affiliations, Applications =
 * pending ones. Approve / decline / remove all PATCH the affiliation and then
 * refetch both lists.
 *
 * WEB-3: clicking a roster row opens the caddie's profile panel. The route keeps
 * the open caddie in the URL (`?caddie=`); without `onCaddieChange` the page
 * keeps it in local state.
 */
export function RosterPage({
  caddieId: controlledCaddieId,
  onCaddieChange,
}: {
  caddieId?: string | null
  onCaddieChange?: (caddieId: string | null) => void
} = {}) {
  const [tab, setTab] = useState<Tab>('roster')
  const [localCaddieId, setLocalCaddieId] = useState<string | null>(null)
  const caddieId = onCaddieChange ? (controlledCaddieId ?? null) : localCaddieId
  const setCaddieId = onCaddieChange ?? setLocalCaddieId
  const approved = useAffiliations('approved')
  const pending = useAffiliations('pending')
  const update = useUpdateAffiliation()

  const busyId = update.isPending ? update.variables.id : undefined
  const act = (a: Affiliation, status: 'approved' | 'removed') => {
    update.mutate({ id: a.id, status })
  }

  const openAffiliation = caddieId
    ? [...(approved.data ?? []), ...(pending.data ?? [])].find((a) => a.caddieId === caddieId)
    : undefined

  return (
    <>
      <PageHeader title="Roster">
        {approved.data && pending.data && (
          <span>
            {plural(approved.data.length, 'caddie', 'caddies')} on your roster ·{' '}
            {pending.data.length} pending
          </span>
        )}
      </PageHeader>

      {update.isError && (
        <div
          role="alert"
          className="mb-4 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          Couldn't update{' '}
          {update.variables.status === 'approved' ? 'the application' : 'the caddie'}:{' '}
          {update.error.message}
        </div>
      )}

      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v as Tab)
        }}
      >
        <TabsList>
          <TabsTrigger value="roster">Roster</TabsTrigger>
          <TabsTrigger value="applications">
            Applications
            {pending.data && pending.data.length > 0 && (
              <span className="rounded-full bg-gold px-2 text-xs text-foreground">
                {pending.data.length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="roster">
          {approved.isPending ? (
            <LoadingState label="Loading roster…" />
          ) : approved.isError ? (
            <ErrorState
              title="Couldn't load your roster"
              error={approved.error}
              onRetry={() => void approved.refetch()}
            />
          ) : (
            <RosterTable
              rows={approved.data}
              busyId={busyId}
              onRemove={(a) => {
                act(a, 'removed')
              }}
              onSelect={(a) => {
                setCaddieId(a.caddieId)
              }}
            />
          )}
        </TabsContent>

        <TabsContent value="applications">
          {pending.isPending ? (
            <LoadingState label="Loading applications…" />
          ) : pending.isError ? (
            <ErrorState
              title="Couldn't load applications"
              error={pending.error}
              onRetry={() => void pending.refetch()}
            />
          ) : (
            <ApplicationsTable
              rows={pending.data}
              busyId={busyId}
              onApprove={(a) => {
                act(a, 'approved')
              }}
              onDecline={(a) => {
                act(a, 'removed')
              }}
            />
          )}
        </TabsContent>
      </Tabs>

      <CaddieProfilePanel
        caddieId={caddieId}
        affiliation={openAffiliation}
        removing={busyId !== undefined && busyId === openAffiliation?.id}
        onClose={() => {
          setCaddieId(null)
        }}
        onRemove={(a) => {
          update.mutate(
            { id: a.id, status: 'removed' },
            {
              onSuccess: () => {
                setCaddieId(null)
              },
            },
          )
        }}
      />
    </>
  )
}
