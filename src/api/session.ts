import { useQuery } from '@tanstack/react-query'
import { api } from './index'
import { unwrap } from './errors'
import type { components } from './schema'

export type Me = components['schemas']['Me']
export type Club = NonNullable<components['schemas']['Club']>

export const sessionKeys = {
  me: ['me'] as const,
  myClub: ['clubs', 'me'] as const,
}

/** GET /me: the caller and whichever profiles they hold (`club` is null for non-club logins). */
export function useMe(enabled = true) {
  return useQuery({
    queryKey: sessionKeys.me,
    queryFn: () => unwrap(api.GET('/me'), 'GET /me'),
    enabled,
    staleTime: 5 * 60_000,
  })
}

/** GET /clubs/me: the signed-in club. Only call it once /me showed a club profile. */
export function useMyClub(enabled = true) {
  return useQuery({
    queryKey: sessionKeys.myClub,
    queryFn: async (): Promise<Club> => {
      const club = await unwrap(api.GET('/clubs/me'), 'GET /clubs/me')
      if (!club) throw new Error('GET /clubs/me returned no club')
      return club
    },
    enabled,
    staleTime: 5 * 60_000,
  })
}
