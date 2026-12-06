import type { components } from './schema'

type ErrorBody = components['schemas']['Error']

/** A non-2xx condor-api response. `code` is the API's stable error code when it sent one. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string | undefined

  constructor(status: number, body: unknown, what: string) {
    const apiError = isErrorBody(body) ? body.error : undefined
    super(apiError?.message ?? `${what} failed (${status})`)
    this.name = 'ApiError'
    this.status = status
    this.code = apiError?.code
  }
}

function isErrorBody(body: unknown): body is ErrorBody {
  return (
    typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'object'
  )
}

/**
 * True when the session can't be used any more: the API rejected the token
 * (401), or Firebase couldn't refresh it (the account was disabled, deleted
 * or its tokens revoked: getIdToken() throws an `auth/...` error).
 */
export function isAuthError(error: unknown): boolean {
  if (error instanceof ApiError) return error.status === 401
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof error.code === 'string' &&
    error.code.startsWith('auth/') &&
    error.code !== 'auth/network-request-failed'
  )
}

/**
 * Unwraps an openapi-fetch result: returns `data`, or throws ApiError.
 *
 *   const me = await unwrap(api.GET('/me'), 'GET /me')
 */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>,
  what: string,
): Promise<T> {
  const { data, error, response } = await call
  if (!response.ok || data === undefined) throw new ApiError(response.status, error, what)
  return data
}
