import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type components } from '@/api'
import { unwrap } from '@/api/errors'

export type Affiliation = components['schemas']['ClubAffiliationView']
export type AffiliationStatus = Affiliation['status']

/** Every query under this key is invalidated after an approve, decline or remove. */
export const affiliationsKey = ['clubs', 'me', 'affiliations'] as const

const PAGE_SIZE = 100 // the API's maximum

/** Loads every affiliation with `status`, following `page.nextOffset`. */
export async function fetchAllAffiliations(status: AffiliationStatus): Promise<Affiliation[]> {
  const items: Affiliation[] = []
  let offset: number | null = 0
  while (offset !== null) {
    const page: components['schemas']['ClubAffiliationPage'] = await unwrap(
      api.GET('/clubs/me/affiliations', {
        params: { query: { status, limit: PAGE_SIZE, offset } },
      }),
      'GET /clubs/me/affiliations',
    )
    items.push(...page.items)
    offset = page.page.nextOffset
  }
  return items
}

export function useAffiliations(status: AffiliationStatus) {
  return useQuery({
    queryKey: [...affiliationsKey, status],
    queryFn: () => fetchAllAffiliations(status),
  })
}

/** Approve a pending caddie, or decline / remove one (`removed`). */
export function useUpdateAffiliation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'approved' | 'removed' }) =>
      unwrap(
        api.PATCH('/clubs/me/affiliations/{id}', {
          params: { path: { id } },
          body: { status },
        }),
        'PATCH /clubs/me/affiliations/{id}',
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: affiliationsKey }),
  })
}
