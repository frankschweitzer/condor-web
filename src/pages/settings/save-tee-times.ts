import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api'
import { unwrap } from '@/api/errors'
import { sessionKeys, type Club, type Me } from '@/api/session'
import type { TeeTimes } from './tee-times'

/** PATCH /clubs/me, then puts the returned club in the cached /clubs/me and /me. */
export function useSaveTeeTimes() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: TeeTimes): Promise<Club> => {
      const club = await unwrap(api.PATCH('/clubs/me', { body }), 'PATCH /clubs/me')
      if (!club) throw new Error('PATCH /clubs/me returned no club')
      return club
    },
    onSuccess: async (club) => {
      // An older GET still in flight must not overwrite the saved club.
      await queryClient.cancelQueries({ queryKey: sessionKeys.myClub, exact: true })
      queryClient.setQueryData<Club>(sessionKeys.myClub, club)
      queryClient.setQueryData<Me>(sessionKeys.me, (me) => me && { ...me, club })
    },
  })
}
