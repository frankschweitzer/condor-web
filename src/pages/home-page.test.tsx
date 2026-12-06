import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { HomePage } from './home-page'

const GET = vi.fn()
vi.mock('@/api', () => ({ api: { GET: (...args: unknown[]) => GET(...args) as unknown } }))

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <HomePage />
    </QueryClientProvider>,
  )
}

describe('HomePage', () => {
  it('shows the API health from /api/healthz', async () => {
    GET.mockResolvedValue({
      data: { status: 'ok', uptimeSeconds: 42 },
      response: { ok: true, status: 200 },
    })
    renderPage()
    expect(await screen.findByText('ok (up 42s)')).toBeInTheDocument()
    expect(GET).toHaveBeenCalledWith('/healthz')
  })

  it('shows an error when the API is unreachable', async () => {
    GET.mockResolvedValue({ error: 'Bad Gateway', response: { ok: false, status: 502 } })
    renderPage()
    expect(await screen.findByText(/down \(GET \/api\/healthz -> 502\)/)).toBeInTheDocument()
  })
})
