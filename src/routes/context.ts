import type { AuthState } from '@/auth/auth-context'

/** Passed to <RouterProvider context>; route guards read `auth` in beforeLoad. */
export interface RouterContext {
  auth: AuthState
}

/** Only same-origin paths, so `?redirect=` can't send anyone off-site. */
export function safeRedirect(target: unknown): string | undefined {
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')
    ? target
    : undefined
}
