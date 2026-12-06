import { QueryClient } from '@tanstack/react-query'
import { ApiError, isAuthError } from '@/api/errors'

/** Retries network and 5xx errors twice; never 4xx or auth errors (they won't fix themselves). */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (isAuthError(error)) return false
  if (error instanceof ApiError && error.status < 500) return false
  return failureCount < 2
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, refetchOnWindowFocus: false },
      mutations: { retry: false },
    },
  })
}
