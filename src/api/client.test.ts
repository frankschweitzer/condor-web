import { describe, expect, it, vi } from 'vitest'
import { createApiClient } from './client'

function fakeFetch() {
  return vi.fn<typeof fetch>(() =>
    Promise.resolve(
      new Response(JSON.stringify({ status: 'ok', uptimeSeconds: 3 }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  )
}

function sentRequest(fetchMock: ReturnType<typeof fakeFetch>): Request {
  const req = fetchMock.mock.calls[0]?.[0]
  if (!(req instanceof Request)) throw new Error('expected a Request')
  return req
}

describe('createApiClient', () => {
  it('calls /api paths and attaches the Firebase ID token', async () => {
    const fetchMock = fakeFetch()
    const api = createApiClient(() => Promise.resolve('id-token-123'), {
      baseUrl: 'http://localhost/api',
      fetch: fetchMock,
    })

    const { data } = await api.GET('/healthz')

    expect(data).toEqual({ status: 'ok', uptimeSeconds: 3 })
    const req = sentRequest(fetchMock)
    expect(new URL(req.url).pathname).toBe('/api/healthz')
    expect(req.headers.get('Authorization')).toBe('Bearer id-token-123')
  })

  it('sends no Authorization header when signed out', async () => {
    const fetchMock = fakeFetch()
    const api = createApiClient(() => Promise.resolve(null), {
      baseUrl: 'http://localhost/api',
      fetch: fetchMock,
    })

    await api.GET('/healthz')

    expect(sentRequest(fetchMock).headers.has('Authorization')).toBe(false)
  })
})
