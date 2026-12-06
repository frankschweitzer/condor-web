import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/states'
import {
  type Booking,
  formatRate,
  shortRef,
  useApprovedCaddies,
  useMarkNoShow,
  useReassignBooking,
} from './bookings'
import { formatTeeTime } from './dates'
import { StatusBadge } from './status-badge'

const REASSIGNABLE: Booking['status'][] = ['requested', 'confirmed']

/**
 * Booking detail with the club's actions: reassign to another approved caddie
 * (back to `requested`), and mark a confirmed booking a no-show. The API
 * decides whether an action is allowed now; its message is shown on refusal.
 */
export function BookingDetailDialog({
  booking,
  timeZone,
  onOpenChange,
}: {
  booking: Booking | null
  timeZone: string
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={booking !== null} onOpenChange={onOpenChange}>
      {booking && (
        // key: reset the form state when another booking opens.
        <BookingDetail key={booking.id} booking={booking} timeZone={timeZone} />
      )}
    </Dialog>
  )
}

function BookingDetail({ booking: initial, timeZone }: { booking: Booking; timeZone: string }) {
  // Show the booking the last action returned, so the dialog reflects it at once.
  const [booking, setBooking] = useState(initial)
  const [caddieId, setCaddieId] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const reassign = useReassignBooking()
  const noShow = useMarkNoShow()
  const canReassign = REASSIGNABLE.includes(booking.status)
  const canNoShow = booking.status === 'confirmed'
  const caddies = useApprovedCaddies(canReassign)
  const busy = reassign.isPending || noShow.isPending
  const error = reassign.error ?? noShow.error

  const options = (caddies.data?.items ?? []).filter((a) => a.caddieId !== booking.caddieId)

  function onReassign(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!caddieId) return
    setNotice(null)
    noShow.reset()
    reassign.mutate(
      { id: booking.id, caddieId },
      {
        onSuccess: (updated) => {
          setBooking(updated)
          setCaddieId('')
          setNotice(`Reassigned to ${updated.caddie.name}. They need to accept the request.`)
        },
      },
    )
  }

  function onNoShow() {
    setNotice(null)
    reassign.reset()
    noShow.mutate(booking.id, {
      onSuccess: (updated) => {
        setBooking(updated)
        setNotice('Marked as a no-show.')
      },
    })
  }

  return (
    <DialogContent className="rounded-[20px] bg-card">
      <DialogHeader>
        <DialogTitle className="font-serif text-2xl font-medium">
          Booking {shortRef(booking.id)}
        </DialogTitle>
        <DialogDescription>{formatTeeTime(booking.teeTime, timeZone)}</DialogDescription>
      </DialogHeader>

      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Status</dt>
        <dd>
          <StatusBadge status={booking.status} />
        </dd>
        <dt className="text-muted-foreground">Member</dt>
        <dd>{booking.golfer.name}</dd>
        <dt className="text-muted-foreground">Caddie</dt>
        <dd>{booking.caddie.name}</dd>
        <dt className="text-muted-foreground">Players</dt>
        <dd>{booking.players}</dd>
        <dt className="text-muted-foreground">Rate</dt>
        <dd>{formatRate(booking.suggestedRateCents)}</dd>
        {booking.notes && (
          <>
            <dt className="text-muted-foreground">Notes</dt>
            <dd className="whitespace-pre-wrap">{booking.notes}</dd>
          </>
        )}
      </dl>

      {notice && (
        <p role="status" className="rounded-xl bg-secondary px-3 py-2 text-sm">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error.message}
        </p>
      )}

      {canReassign && (
        <form onSubmit={onReassign} className="flex flex-col gap-2 border-t border-border pt-4">
          <label htmlFor="reassign-caddie" className="text-sm font-medium">
            Reassign to
          </label>
          {caddies.isPending ? (
            <Spinner className="size-5" />
          ) : caddies.isError ? (
            <p className="text-sm text-destructive">
              Couldn't load caddies: {caddies.error.message}
            </p>
          ) : (
            <div className="flex gap-2">
              <select
                id="reassign-caddie"
                value={caddieId}
                onChange={(e) => {
                  setCaddieId(e.target.value)
                }}
                disabled={busy || options.length === 0}
                className="h-9 flex-1 rounded-md border border-input bg-background px-3 text-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <option value="">
                  {options.length === 0 ? 'No other approved caddies' : 'Choose a caddie…'}
                </option>
                {options.map((a) => (
                  <option key={a.caddieId} value={a.caddieId}>
                    {a.caddie.name}
                    {a.level ? ` (${a.level})` : ''}
                  </option>
                ))}
              </select>
              <Button type="submit" disabled={busy || !caddieId}>
                {reassign.isPending ? 'Reassigning…' : 'Reassign'}
              </Button>
            </div>
          )}
        </form>
      )}

      {canNoShow && (
        <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
          <p className="text-sm text-muted-foreground">Caddie didn't turn up?</p>
          <Button variant="destructive" onClick={onNoShow} disabled={busy}>
            {noShow.isPending ? 'Marking…' : 'Mark no-show'}
          </Button>
        </div>
      )}
    </DialogContent>
  )
}
