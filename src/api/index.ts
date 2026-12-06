import { auth } from '@/lib/firebase'
import { createApiClient } from './client'

export const api = createApiClient(async () =>
  auth.currentUser ? auth.currentUser.getIdToken() : null,
)

export type { paths, components } from './schema'
