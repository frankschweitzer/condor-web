import { useState, type ReactNode } from 'react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { ErrorState, LoadingState, Spinner } from '@/components/states'
import { cn } from '@/lib/utils'
import type { Affiliation } from './affiliations'
import {
  initials,
  useCaddie,
  useCaddieReviews,
  type CaddieReview,
  type PublicCaddie,
} from './caddie-profile'
import { formatBirthDate, formatHandicap, formatRate, formatYears } from './sort'
import { ConfirmDialog } from './ui'

/**
 * WEB-3: right-hand panel with a caddie's profile, their standing at this club
 * (from the roster row) and golfers' reviews. Read-only apart from Remove,
 * which is the same action as the roster row's button.
 */
export function CaddieProfilePanel({
  caddieId,
  affiliation,
  removing,
  onClose,
  onRemove,
}: {
  /** The open caddie; null keeps the panel closed. */
  caddieId: string | null
  /** The caddie's roster row, when they are on this club's roster. */
  affiliation?: Affiliation
  /** True while the remove request is in flight. */
  removing?: boolean
  onClose: () => void
  onRemove: (affiliation: Affiliation) => void
}) {
  return (
    <DialogPrimitive.Root
      open={caddieId !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/30" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-border bg-background shadow-xl outline-none"
        >
          {caddieId && (
            <PanelBody
              key={caddieId}
              caddieId={caddieId}
              affiliation={affiliation}
              removing={removing ?? false}
              onRemove={onRemove}
            />
          )}
          <DialogPrimitive.Close className="absolute top-4 right-4 flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground">
            <span aria-hidden className="text-xl leading-none">
              ×
            </span>
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function PanelBody({
  caddieId,
  affiliation,
  removing,
  onRemove,
}: {
  caddieId: string
  affiliation?: Affiliation
  removing: boolean
  onRemove: (affiliation: Affiliation) => void
}) {
  const query = useCaddie(caddieId)
  const [confirming, setConfirming] = useState(false)
  // Show the roster row's copy of the profile while the full one loads.
  const caddie: PublicCaddie | undefined = query.data ?? affiliation?.caddie

  if (!caddie) {
    return (
      <>
        <DialogPrimitive.Title className="sr-only">Caddie profile</DialogPrimitive.Title>
        {query.isError ? (
          <ErrorState
            title="Couldn't load this caddie"
            error={query.error}
            onRetry={() => void query.refetch()}
            className="my-auto px-6"
          />
        ) : (
          <LoadingState label="Loading profile…" className="my-auto" />
        )}
      </>
    )
  }

  const onRoster = affiliation?.status === 'approved'

  return (
    <>
      <div className="flex-1 overflow-y-auto px-6 pt-8 pb-6">
        <header className="flex items-center gap-4 pr-8">
          {caddie.photoUrl ? (
            <img src={caddie.photoUrl} alt="" className="size-16 rounded-full object-cover" />
          ) : (
            <span
              aria-hidden
              className="flex size-16 shrink-0 items-center justify-center rounded-full bg-brand-2 text-lg font-medium text-brand-foreground"
            >
              {initials(caddie.name)}
            </span>
          )}
          <div className="flex flex-col gap-1">
            <DialogPrimitive.Title className="font-serif text-3xl leading-tight font-medium">
              {caddie.name}
            </DialogPrimitive.Title>
            <p className="text-sm text-muted-foreground">
              <Stars value={caddie.ratingAvg} count={caddie.ratingCount} /> ·{' '}
              {formatYears(caddie.yearsExperience)} experience
            </p>
          </div>
        </header>

        <p className="mt-5 rounded-2xl bg-secondary px-4 py-3 text-xs text-muted-foreground">
          Profiles are written by the caddie. Your club can hide or request removal, but cannot
          edit.
        </p>

        {affiliation && (
          <Section title="At your club">
            <dl className="grid grid-cols-2 gap-3">
              <Fact label="Status">
                <span className="capitalize">{affiliation.status}</span>
              </Fact>
              {affiliation.level && <Fact label="Level">{affiliation.level}</Fact>}
              <Fact label="Rounds">{affiliation.loopsCompleted}</Fact>
              <Fact label="Rate">{formatRate(affiliation.suggestedRateCents)}</Fact>
            </dl>
          </Section>
        )}

        <Section title="Details">
          <dl className="grid grid-cols-2 gap-3">
            <Fact label="Birth date">
              {formatBirthDate(affiliation?.caddie.birthDate ?? null, caddie.age)}
            </Fact>
            <Fact label="Handicap">{formatHandicap(caddie.handicap)}</Fact>
            <Fact label="Trained at" className="col-span-2">
              {caddie.trainedAt ?? '—'}
            </Fact>
          </dl>
        </Section>

        <Section title="Bio">
          {caddie.bio ? (
            <p className="text-sm whitespace-pre-line">{caddie.bio}</p>
          ) : (
            <p className="text-sm text-muted-foreground">No bio yet.</p>
          )}
        </Section>

        <Section title="Reviews">
          <Reviews caddieId={caddieId} />
        </Section>
      </div>

      {onRoster && (
        <footer className="border-t border-border px-6 py-4">
          <Button
            variant="outline"
            className="w-full"
            disabled={removing}
            onClick={() => {
              setConfirming(true)
            }}
          >
            {removing ? 'Removing…' : 'Remove from roster'}
          </Button>
          <ConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            title={`Remove ${caddie.name}?`}
            description="They will be taken off your roster and your members won't be able to book them here. They can apply again later."
            confirmLabel="Remove"
            onConfirm={() => {
              onRemove(affiliation)
            }}
          />
        </footer>
      )}
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="mb-2 font-serif text-xl font-medium">{title}</h3>
      {children}
    </section>
  )
}

function Fact({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('rounded-2xl border border-border bg-card px-4 py-3', className)}>
      <dt className="text-xs tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-1 font-medium">{children}</dd>
    </div>
  )
}

function Stars({ value, count }: { value: number; count: number }) {
  if (count === 0) return <span>No ratings yet</span>
  return (
    <span>
      <span aria-hidden className="text-gold">
        ★
      </span>{' '}
      {value.toFixed(1)} ({count} {count === 1 ? 'review' : 'reviews'})
    </span>
  )
}

const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

function Reviews({ caddieId }: { caddieId: string }) {
  const reviews = useCaddieReviews(caddieId)

  // A failed "show more" keeps the pages already loaded, so only an error with
  // no data replaces the list.
  if (!reviews.data) {
    return reviews.isError ? (
      <ErrorState
        title="Couldn't load reviews"
        error={reviews.error}
        onRetry={() => void reviews.refetch()}
        className="py-8"
      />
    ) : (
      <LoadingState label="Loading reviews…" className="py-8" />
    )
  }

  const items = reviews.data.pages.flatMap((p) => p.items)
  if (items.length === 0) return <p className="text-sm text-muted-foreground">No reviews yet</p>

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {items.map((r) => (
          <ReviewItem key={r.id} review={r} />
        ))}
      </ul>
      {reviews.isFetchNextPageError && (
        <p role="alert" className="text-sm text-destructive">
          Couldn't load more reviews: {reviews.error.message}
        </p>
      )}
      {reviews.hasNextPage && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          disabled={reviews.isFetchingNextPage}
          onClick={() => void reviews.fetchNextPage()}
        >
          {reviews.isFetchingNextPage ? <Spinner className="size-4" /> : 'Show more reviews'}
        </Button>
      )}
    </div>
  )
}

function ReviewItem({ review }: { review: CaddieReview }) {
  const stars = Math.min(5, Math.max(0, Math.round(review.rating)))
  return (
    <li className="rounded-2xl border border-border bg-card px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{review.reviewer.name}</span>
        <time dateTime={review.createdAt} className="text-xs text-muted-foreground">
          {dateFormat.format(new Date(review.createdAt))}
        </time>
      </div>
      <p className="text-sm text-gold" aria-label={`${review.rating} out of 5 stars`}>
        {'★'.repeat(stars)}
        <span className="text-border">{'★'.repeat(5 - stars)}</span>
      </p>
      {review.comment && <p className="mt-1 text-sm">{review.comment}</p>}
    </li>
  )
}
