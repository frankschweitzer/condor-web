import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import { unwrap } from '@/api/errors'
import type { components } from '@/api/schema'
import { addDays, daysBetween } from './dates'

export type Booking = components['schemas']['BookingView']
export type BookingStatus = Booking['status']
export type Affiliation = components['schemas']['ClubAffiliationView']

export const activityKeys = {
  all: ['clubs', 'me', 'bookings'] as const,
  day: (date: string) => ['clubs', 'me', 'bookings', date] as const,
  approvedCaddies: ['clubs', 'me', 'affiliations', 'approved'] as const,
}

export type TabId = 'upcoming' | 'cancellations' | 'played'

export const TABS: { id: TabId; label: string; statuses: BookingStatus[]; newestFirst: boolean }[] =
  [
    {
      id: 'upcoming',
      label: 'Upcoming',
      statuses: ['requested', 'confirmed', 'checked_in'],
      newestFirst: false,
    },
    {
      id: 'cancellations',
      label: 'Cancellations',
      statuses: ['cancelled', 'declined', 'no_show'],
      newestFirst: true,
    },
    { id: 'played', label: 'Played', statuses: ['completed'], newestFirst: true },
  ]

export const STATUS_LABELS: Record<BookingStatus, string> = {
  requested: 'Requested',
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  completed: 'Played',
  cancelled: 'Cancelled',
  declined: 'Declined',
  no_show: 'No-show',
}

/** Days loaded either side of the anchor day. */
export const WINDOW_DAYS = 7

/** The days shown for a window centred on `anchor`. */
export function windowDays(anchor: string): string[] {
  return daysBetween(addDays(anchor, -WINDOW_DAYS), addDays(anchor, WINDOW_DAYS))
}

/**
 * GET /clubs/me/bookings takes one local day, so a range is one request per
 * day. Each day is cached on its own, so moving the window refetches only the
 * new days.
 */
export function useClubBookings(days: string[], enabled: boolean) {
  return useQueries({
    queries: days.map((date) => ({
      queryKey: activityKeys.day(date),
      queryFn: () =>
        unwrap(
          api.GET('/clubs/me/bookings', { params: { query: { date } } }),
          'GET /clubs/me/bookings',
        ),
      enabled,
    })),
    combine: (results) => {
      const error = results.find((r) => r.isError)?.error
      return {
        isPending: results.some((r) => r.isPending),
        error,
        bookings: results.flatMap((r) => r.data?.items ?? []),
        refetchFailed: () => {
          for (const r of results) if (r.isError) void r.refetch()
        },
      }
    },
  })
}

/** Approved caddies at the club, for the reassign picker (first 100). */
export function useApprovedCaddies(enabled: boolean) {
  return useQuery({
    queryKey: activityKeys.approvedCaddies,
    queryFn: () =>
      unwrap(
        api.GET('/clubs/me/affiliations', {
          params: { query: { status: 'approved', limit: 100 } },
        }),
        'GET /clubs/me/affiliations',
      ),
    enabled,
    staleTime: 60_000,
  })
}

export function useReassignBooking() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, caddieId }: { id: string; caddieId: string }) =>
      unwrap(
        api.POST('/bookings/{id}/reassign', { params: { path: { id } }, body: { caddieId } }),
        'Reassign',
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: activityKeys.all }),
  })
}

export function useMarkNoShow() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.POST('/bookings/{id}/no-show', { params: { path: { id } } }), 'Mark no-show'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: activityKeys.all }),
  })
}

/** 'A1B2C3D4': a short ref until the API has human-readable codes. */
export function shortRef(id: string): string {
  return id.slice(0, 8).toUpperCase()
}

export function formatRate(cents: number | null): string {
  if (cents === null) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100)
}
