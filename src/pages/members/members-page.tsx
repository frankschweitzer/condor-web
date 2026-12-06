import { useState } from 'react'
import { useMyClub } from '@/api/session'
import { PageHeader } from '@/components/page-header'
import { EmptyState, ErrorState, LoadingState } from '@/components/states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { RevokeDialog } from './revoke-dialog'
import {
  useMemberships,
  useSetMembershipStatus,
  type Membership,
  type MembershipAction,
} from './memberships'

type Tab = 'pending' | 'active'

/** WEB-6: approve golfers asking to join, and revoke members. */
export function MembersPage() {
  const [tab, setTab] = useState<Tab>('pending')
  // Same query key as the Pending tab, so this shares its cache.
  const pending = useMemberships('pending')
  const pendingCount = pending.data?.length

  return (
    <>
      <PageHeader title="Members" />
      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as Tab)
        }}
        className="gap-4"
      >
        <TabsList>
          <TabsTrigger value="pending" className="px-4">
            Pending
            {pendingCount ? (
              <Badge className="bg-gold text-brand" aria-label={`${pendingCount} pending`}>
                {pendingCount}
                {pending.hasNextPage ? '+' : ''}
              </Badge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="active" className="px-4">
            Members
          </TabsTrigger>
        </TabsList>
        <TabsContent value="pending">
          <PendingList />
        </TabsContent>
        <TabsContent value="active">
          <ActiveList />
        </TabsContent>
      </Tabs>
    </>
  )
}

function PendingList() {
  const query = useMemberships('pending')
  const setStatus = useSetMembershipStatus()
  const formatDate = useClubDateFormatter()

  if (query.isPending) return <LoadingState label="Loading requests…" />
  if (query.isError)
    return (
      <ErrorState
        title="Couldn't load requests"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    )
  if (query.data.length === 0)
    return (
      <EmptyState
        title="No pending requests"
        description="When a golfer asks to join your club in the Condor app, they'll appear here for you to approve."
      />
    )

  const busyId = setStatus.isPending ? setStatus.variables.id : null
  const act = (membership: Membership, status: MembershipAction) => {
    setStatus.mutate({ id: membership.id, status })
  }

  return (
    <ListCard>
      <MutationError error={setStatus.error} />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-5">Golfer</TableHead>
            <TableHead>Member number</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Requested</TableHead>
            <TableHead className="pr-5 text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {query.data.map((m) => (
            <TableRow key={m.id}>
              <TableCell className="pl-5 font-medium">{m.golfer.name}</TableCell>
              <TableCell>{m.memberNumber ?? <Muted>—</Muted>}</TableCell>
              <TableCell>
                <RoleBadge role={m.role} />
              </TableCell>
              <TableCell>{formatDate(m.createdAt)}</TableCell>
              <TableCell className="pr-5">
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyId !== null}
                    aria-label={`Decline ${m.golfer.name}`}
                    onClick={() => {
                      act(m, 'revoked')
                    }}
                  >
                    Decline
                  </Button>
                  <Button
                    size="sm"
                    disabled={busyId !== null}
                    aria-label={`Approve ${m.golfer.name}`}
                    onClick={() => {
                      act(m, 'active')
                    }}
                  >
                    {busyId === m.id && setStatus.variables?.status === 'active'
                      ? 'Approving…'
                      : 'Approve'}
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <LoadMore query={query} />
    </ListCard>
  )
}

function ActiveList() {
  const query = useMemberships('active')
  const setStatus = useSetMembershipStatus()
  const [revoking, setRevoking] = useState<Membership | null>(null)

  if (query.isPending) return <LoadingState label="Loading members…" />
  if (query.isError)
    return (
      <ErrorState
        title="Couldn't load members"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    )
  if (query.data.length === 0)
    return (
      <EmptyState
        title="No members yet"
        description="Golfers you approve can search for caddies and book at your club. They'll be listed here."
      />
    )

  return (
    <ListCard>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-5">Golfer</TableHead>
            <TableHead>Member number</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Handicap</TableHead>
            <TableHead className="pr-5 text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {query.data.map((m) => (
            <TableRow key={m.id}>
              <TableCell className="pl-5 font-medium">{m.golfer.name}</TableCell>
              <TableCell>{m.memberNumber ?? <Muted>—</Muted>}</TableCell>
              <TableCell>
                <RoleBadge role={m.role} />
              </TableCell>
              <TableCell>{m.golfer.handicap ?? <Muted>—</Muted>}</TableCell>
              <TableCell className="pr-5 text-right">
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:text-destructive"
                  aria-label={`Revoke ${m.golfer.name}`}
                  onClick={() => {
                    setStatus.reset()
                    setRevoking(m)
                  }}
                >
                  Revoke
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <LoadMore query={query} />
      <RevokeDialog
        membership={revoking}
        pending={setStatus.isPending}
        error={setStatus.error}
        onCancel={() => {
          setRevoking(null)
        }}
        onConfirm={(m) => {
          setStatus.mutate(
            { id: m.id, status: 'revoked' },
            {
              onSuccess: () => {
                setRevoking(null)
              },
            },
          )
        }}
      />
    </ListCard>
  )
}

function ListCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[20px] border border-border bg-card">{children}</div>
  )
}

function MutationError({ error }: { error: Error | null }) {
  if (!error) return null
  return (
    <p role="alert" className="border-b border-border bg-destructive/10 px-5 py-3 text-sm">
      {error.message}
    </p>
  )
}

function LoadMore({ query }: { query: ReturnType<typeof useMemberships> }) {
  if (!query.hasNextPage) return null
  return (
    <div className="flex justify-center border-t border-border p-3">
      <Button
        variant="ghost"
        size="sm"
        disabled={query.isFetchingNextPage}
        onClick={() => void query.fetchNextPage()}
      >
        {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
      </Button>
    </div>
  )
}

function RoleBadge({ role }: { role: Membership['role'] }) {
  return (
    <Badge variant="outline" className="capitalize">
      {role}
    </Badge>
  )
}

function Muted({ children }: { children: React.ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>
}

/** Formats a timestamp as a date in the club's timezone (the browser's until /clubs/me loads). */
function useClubDateFormatter() {
  const { data: club } = useMyClub()
  const format = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: club?.timezone,
  })
  return (iso: string) => format.format(new Date(iso))
}
