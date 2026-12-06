import { useMemo, useState } from 'react'
import { useMyClub } from '@/api/session'
import { PageHeader } from '@/components/page-header'
import { EmptyState, ErrorState, LoadingState } from '@/components/states'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { BookingDetailDialog } from './booking-detail-dialog'
import {
  type Booking,
  formatRate,
  shortRef,
  TABS,
  type TabId,
  useClubBookings,
  WINDOW_DAYS,
  windowDays,
} from './bookings'
import { addDays, formatDay, formatTeeTime, localToday } from './dates'
import { StatusBadge } from './status-badge'

/**
 * Activity: the club's bookings for the two weeks around a day (default today),
 * split into Upcoming / Cancellations / Played, with reassign and no-show in
 * the booking detail.
 */
export function ActivityPage() {
  const club = useMyClub()
  if (club.isPending) return <LoadingState />
  if (club.isError) {
    return (
      <ErrorState
        title="Couldn't load your club"
        error={club.error}
        onRetry={() => void club.refetch()}
      />
    )
  }
  return <Activity timeZone={club.data.timezone} />
}

function Activity({ timeZone }: { timeZone: string }) {
  const today = localToday(timeZone)
  const [weekOffset, setWeekOffset] = useState(0)
  const [tab, setTab] = useState<TabId>('upcoming')
  const [selected, setSelected] = useState<Booking | null>(null)

  const anchor = addDays(today, weekOffset * 7)
  const days = useMemo(() => windowDays(anchor), [anchor])
  const rangeLabel = `${formatDay(addDays(anchor, -WINDOW_DAYS))} – ${formatDay(addDays(anchor, WINDOW_DAYS))}`
  const { isPending, error, bookings, refetchFailed } = useClubBookings(days, true)

  const byTab = useMemo(() => {
    const result = {} as Record<TabId, Booking[]>
    for (const t of TABS) {
      const rows = bookings.filter((b) => t.statuses.includes(b.status))
      rows.sort((a, b) =>
        t.newestFirst ? b.teeTime.localeCompare(a.teeTime) : a.teeTime.localeCompare(b.teeTime),
      )
      result[t.id] = rows
    }
    return result
  }, [bookings])

  const agreedUpcomingCents = byTab.upcoming.reduce(
    (sum, b) => sum + (b.suggestedRateCents ?? 0),
    0,
  )

  return (
    <>
      <PageHeader title="Activity">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            aria-label="Previous week"
            onClick={() => {
              setWeekOffset((w) => w - 1)
            }}
          >
            ←
          </Button>
          <span className="min-w-36 text-center text-foreground" data-testid="window-label">
            {rangeLabel}
          </span>
          <Button
            variant="outline"
            size="sm"
            aria-label="Next week"
            onClick={() => {
              setWeekOffset((w) => w + 1)
            }}
          >
            →
          </Button>
          {weekOffset !== 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setWeekOffset(0)
              }}
            >
              Today
            </Button>
          )}
        </div>
      </PageHeader>

      {isPending ? (
        <LoadingState label="Loading bookings…" />
      ) : error ? (
        <ErrorState title="Couldn't load bookings" error={error} onRetry={refetchFailed} />
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <StatTile label="Upcoming rounds" value={String(byTab.upcoming.length)} />
            <StatTile label="Cancellations" value={String(byTab.cancellations.length)} />
            <StatTile label="Agreed upcoming" value={formatRate(agreedUpcomingCents)} />
          </div>

          <Tabs
            value={tab}
            onValueChange={(v) => {
              setTab(v as TabId)
            }}
          >
            <TabsList className="mb-2">
              {TABS.map((t) => (
                <TabsTrigger key={t.id} value={t.id} className="px-4">
                  {t.label}
                  <span className="text-muted-foreground">{byTab[t.id].length}</span>
                </TabsTrigger>
              ))}
            </TabsList>
            {TABS.map((t) => (
              <TabsContent key={t.id} value={t.id}>
                {byTab[t.id].length === 0 ? (
                  <EmptyState
                    title={`No ${t.label.toLowerCase()} bookings`}
                    description={`Nothing from ${rangeLabel}.`}
                  />
                ) : (
                  <BookingsTable
                    bookings={byTab[t.id]}
                    timeZone={timeZone}
                    onSelect={setSelected}
                  />
                )}
              </TabsContent>
            ))}
          </Tabs>
          <p className="mt-3 text-xs text-muted-foreground">
            Showing {WINDOW_DAYS} days either side of {formatDay(anchor)}. Times are in {timeZone}.
            Rates are settled directly between member and caddie.
          </p>
        </>
      )}

      <BookingDetailDialog
        booking={selected}
        timeZone={timeZone}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      />
    </>
  )
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[20px] border border-border bg-card px-5 py-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="font-serif text-3xl font-medium">{value}</p>
    </div>
  )
}

function BookingsTable({
  bookings,
  timeZone,
  onSelect,
}: {
  bookings: Booking[]
  timeZone: string
  onSelect: (b: Booking) => void
}) {
  return (
    <div className="overflow-hidden rounded-[20px] border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-5">Ref</TableHead>
            <TableHead>Tee time</TableHead>
            <TableHead>Member</TableHead>
            <TableHead>Caddie</TableHead>
            <TableHead>Rate</TableHead>
            <TableHead className="pr-5">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {bookings.map((b) => (
            <TableRow
              key={b.id}
              tabIndex={0}
              aria-label={`Booking ${shortRef(b.id)}`}
              className="cursor-pointer"
              onClick={() => {
                onSelect(b)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(b)
                }
              }}
            >
              <TableCell className="pl-5 font-mono text-xs">{shortRef(b.id)}</TableCell>
              <TableCell>{formatTeeTime(b.teeTime, timeZone)}</TableCell>
              <TableCell>{b.golfer.name}</TableCell>
              <TableCell>{b.caddie.name}</TableCell>
              <TableCell>{formatRate(b.suggestedRateCents)}</TableCell>
              <TableCell className="pr-5">
                <StatusBadge status={b.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
