import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import { unwrap } from '@/api/errors'
import type { components } from '@/api/schema'

export type Membership = components['schemas']['ClubMembershipView']
export type MembershipStatus = Membership['status']
/** The PATCH body only accepts these: there's no separate "declined" status, so Decline = revoked. */
export type MembershipAction = 'active' | 'revoked'

const PAGE_SIZE = 50

export const membershipKeys = {
  all: ['clubs', 'me', 'memberships'] as const,
  byStatus: (status: MembershipStatus) => [...membershipKeys.all, status] as const,
}

/** GET /clubs/me/memberships?status=…, a page at a time (the API caps `limit` at 100). */
export function useMemberships(status: MembershipStatus) {
  return useInfiniteQuery({
    queryKey: membershipKeys.byStatus(status),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/clubs/me/memberships', {
          params: { query: { status, limit: PAGE_SIZE, offset: pageParam } },
        }),
        'GET /clubs/me/memberships',
      ),
    getNextPageParam: (last) => last.page.nextOffset ?? undefined,
    select: (data) => data.pages.flatMap((page) => page.items),
  })
}

/** PATCH /clubs/me/memberships/:id { status }, then refetches every membership list. */
export function useSetMembershipStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: MembershipAction }) =>
      unwrap(
        api.PATCH('/clubs/me/memberships/{id}', {
          params: { path: { id } },
          body: { status },
        }),
        'PATCH /clubs/me/memberships/:id',
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: membershipKeys.all }),
  })
}
