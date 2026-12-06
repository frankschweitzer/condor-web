import { describe, expect, it } from 'vitest'
import { shouldRetry } from '@/lib/query-client'
import { safeRedirect } from '@/routes/context'
import { ApiError, isAuthError, unwrap } from './errors'

const res = (status: number) => ({ ok: status >= 200 && status < 300, status }) as Response

describe('unwrap', () => {
  it('returns data on success', async () => {
    await expect(
      unwrap(Promise.resolve({ data: { a: 1 }, response: res(200) }), 'GET /x'),
    ).resolves.toEqual({ a: 1 })
  })

  it('throws ApiError with the API code and message', async () => {
    const call = Promise.resolve({
      error: { error: { code: 'forbidden', message: 'Club only' } },
      response: res(403),
    })
    await expect(unwrap(call, 'GET /x')).rejects.toMatchObject({
      name: 'ApiError',
      status: 403,
      code: 'forbidden',
      message: 'Club only',
    })
  })

  it('falls back to a generic message for a non-JSON error', async () => {
    await expect(
      unwrap(Promise.resolve({ error: 'Bad Gateway', response: res(502) }), 'GET /x'),
    ).rejects.toThrow('GET /x failed (502)')
  })
})

describe('isAuthError', () => {
  it('is true for a 401 and for Firebase token errors', () => {
    expect(isAuthError(new ApiError(401, undefined, 'x'))).toBe(true)
    expect(isAuthError({ code: 'auth/user-token-expired' })).toBe(true)
    expect(isAuthError({ code: 'auth/user-disabled' })).toBe(true)
  })

  it('is false for 403, 5xx, network errors and anything else', () => {
    expect(isAuthError(new ApiError(403, undefined, 'x'))).toBe(false)
    expect(isAuthError(new ApiError(500, undefined, 'x'))).toBe(false)
    expect(isAuthError({ code: 'auth/network-request-failed' })).toBe(false)
    expect(isAuthError(new TypeError('Failed to fetch'))).toBe(false)
  })
})

describe('shouldRetry', () => {
  it('retries network and 5xx errors twice, never 4xx or auth errors', () => {
    expect(shouldRetry(0, new TypeError('Failed to fetch'))).toBe(true)
    expect(shouldRetry(1, new ApiError(503, undefined, 'x'))).toBe(true)
    expect(shouldRetry(2, new ApiError(503, undefined, 'x'))).toBe(false)
    expect(shouldRetry(0, new ApiError(404, undefined, 'x'))).toBe(false)
    expect(shouldRetry(0, new ApiError(401, undefined, 'x'))).toBe(false)
  })
})

describe('safeRedirect', () => {
  it('keeps same-origin paths and drops everything else', () => {
    expect(safeRedirect('/activity?x=1')).toBe('/activity?x=1')
    expect(safeRedirect('//evil.example')).toBeUndefined()
    expect(safeRedirect('https://evil.example')).toBeUndefined()
    expect(safeRedirect(42)).toBeUndefined()
  })
})
