import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { api, type components } from '@/api'
import { unwrap } from '@/api/errors'

export type PublicCaddie = components['schemas']['PublicCaddie']
export type CaddieReview = components['schemas']['CaddieReview']

export const REVIEWS_PAGE_SIZE = 10

/** A caddie's public profile (`GET /caddies/{id}`). */
export function useCaddie(id: string) {
  return useQuery({
    queryKey: ['caddies', id],
    queryFn: () =>
      unwrap(api.GET('/caddies/{id}', { params: { path: { id } } }), 'GET /caddies/{id}'),
  })
}

/** Golfers' reviews of a caddie, newest first, a page at a time. */
export function useCaddieReviews(id: string) {
  return useInfiniteQuery({
    queryKey: ['caddies', id, 'reviews'],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/caddies/{id}/reviews', {
          params: { path: { id }, query: { limit: REVIEWS_PAGE_SIZE, offset: pageParam } },
        }),
        'GET /caddies/{id}/reviews',
      ),
    getNextPageParam: (last) => last.page.nextOffset,
  })
}

/** Up to two initials for an avatar without a photo. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}
