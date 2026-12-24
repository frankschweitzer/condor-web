import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, Outlet, RouterProvider } from '@tanstack/react-router'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/lib/query-client'
import { createAppRouter } from '@/router'
import type { Affiliation } from './affiliations'
import type { CaddieReview, PublicCaddie } from './caddie-profile'
import { RosterPage } from './roster-page'

// Fake condor-api: roster rows, caddie profiles and reviews, plus PATCH.
type Reply = { status: number; body?: unknown }
type Init = {
  params: {
    path?: { id: string }
    query?: { status?: string; limit?: number; offset?: number }
  }
  body?: { status: 'approved' | 'removed' }
}

let rows: Affiliation[] = []
let caddies: Record<string, PublicCaddie> = {}
let reviews: Record<string, CaddieReview[]> = {}
let caddieFailure: Reply | null = null
let reviewsFailure: Reply | null = null

function reply({ status, body }: Reply) {
  const ok = status >= 200 && status < 300
  return Promise.resolve({
    data: ok ? body : undefined,
    error: ok ? undefined : body,
    response: { ok, status },
  })
}

const notFound = { status: 404, body: { error: { code: 'not_found', message: 'Not found' } } }

const GET = vi.fn((path: string, init: Init) => {
  if (path === '/clubs/me/affiliations') {
    const items = rows.filter((a) => a.status === init.params.query?.status)
    return reply({
      status: 200,
      body: { items, page: { limit: 100, offset: 0, nextOffset: null } },
    })
  }
  const id = init.params.path?.id ?? ''
  if (path === '/caddies/{id}') {
    if (caddieFailure) return reply(caddieFailure)
    const c = caddies[id]
    return reply(c ? { status: 200, body: c } : notFound)
  }
  if (path === '/caddies/{id}/reviews') {
    if (reviewsFailure) return reply(reviewsFailure)
    const all = reviews[id] ?? []
    const limit = init.params.query?.limit ?? 20
    const offset = init.params.query?.offset ?? 0
    const next = offset + limit < all.length ? offset + limit : null
    return reply({
      status: 200,
      body: { items: all.slice(offset, offset + limit), page: { limit, offset, nextOffset: next } },
    })
  }
  return reply(notFound)
})

const PATCH = vi.fn((_path: string, init: Init) => {
  const row = rows.find((a) => a.id === init.params.path?.id)
  if (!row || !init.body) return reply(notFound)
  row.status = init.body.status
  return reply({ status: 200, body: row })
})

vi.mock('@/api', () => ({
  api: {
    GET: (path: string, init: Init) => GET(path, init),
    PATCH: (path: string, init: Init) => PATCH(path, init),
  },
}))

// The real top bar loads /me; the route tests only need the roster route.
vi.mock('@/components/shell/app-layout', () => ({ AppLayout: () => <Outlet /> }))

function caddie(id: string, name: string, overrides: Partial<PublicCaddie> = {}): PublicCaddie {
  return {
    id,
    name,
    photoUrl: null,
    bio: null,
    yearsExperience: 3,
    ratingAvg: 0,
    ratingCount: 0,
    age: null,
    handicap: null,
    trainedAt: null,
    ...overrides,
  }
}

function row(c: PublicCaddie, overrides: Partial<Affiliation> = {}): Affiliation {
  return {
    id: `aff-${c.id}`,
    caddieId: c.id,
    clubId: 'club-1',
    status: 'approved',
    level: null,
    suggestedRateCents: 12000,
    loopsCompleted: 30,
    createdAt: '2026-11-01T12:00:00.000Z',
    updatedAt: '2026-11-01T12:00:00.000Z',
    caddie: { ...c, status: 'active', birthDate: null },
    ...overrides,
  }
}

function review(n: number, overrides: Partial<CaddieReview> = {}): CaddieReview {
  return {
    id: `rev-${n}`,
    rating: 5,
    comment: `Comment ${n}`,
    createdAt: '2026-11-20T15:00:00.000Z',
    reviewer: { id: `golfer-${n}`, name: `Golfer ${n}`, photoUrl: null },
    ...overrides,
  }
}

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RosterPage />
    </QueryClientProvider>,
  )
}

async function openProfile(name: string) {
  const user = userEvent.setup()
  await user.click(await screen.findByText(name))
  return { user, panel: await screen.findByRole('dialog', { name }) }
}

beforeEach(() => {
  GET.mockClear()
  PATCH.mockClear()
  caddieFailure = null
  reviewsFailure = null
  const ben = caddie('c-ben', 'Ben Hogan', {
    bio: 'Thirty years on the bag.',
    yearsExperience: 10,
    ratingAvg: 4.5,
    ratingCount: 2,
    age: 36,
    handicap: 4.2,
    trainedAt: 'Bandon Dunes caddie program',
  })
  const annika = caddie('c-annika', 'Annika Sorenstam')
  caddies = { [ben.id]: ben, [annika.id]: annika }
  rows = [
    row(ben, { level: 'A', caddie: { ...ben, status: 'active', birthDate: '1990-03-04' } }),
    row(annika, { suggestedRateCents: null, loopsCompleted: 0 }),
  ]
  reviews = {
    [ben.id]: [
      review(1, { rating: 5, comment: 'Read every putt.' }),
      review(2, { rating: 4, comment: null }),
    ],
  }
})

describe('CaddieProfilePanel', () => {
  it('opens from a roster row with the profile, club details and reviews', async () => {
    renderPage()
    const { panel } = await openProfile('Ben Hogan')
    const p = within(panel)

    expect(p.getByText(/Profiles are written by the caddie/)).toBeInTheDocument()
    expect(p.getByText(/4\.5 \(2 reviews\)/)).toBeInTheDocument()
    expect(p.getByText(/10 yrs experience/)).toBeInTheDocument()
    expect(await p.findByText('Thirty years on the bag.')).toBeInTheDocument()

    // From the roster row.
    expect(p.getByText('Level').nextSibling).toHaveTextContent('A')
    expect(p.getByText('Rounds').nextSibling).toHaveTextContent('30')
    expect(p.getByText('Rate').nextSibling).toHaveTextContent('$120')
    expect(p.getByText('Status').nextSibling).toHaveTextContent('approved')

    // Read-only caddie details: birth date from the roster row, the rest from the profile.
    expect(p.getByText('Birth date').nextSibling).toHaveTextContent('Mar 4, 1990 (36)')
    expect(p.getByText('Handicap').nextSibling).toHaveTextContent('4.2')
    expect(p.getByText('Trained at').nextSibling).toHaveTextContent('Bandon Dunes caddie program')

    expect(await p.findByText('Read every putt.')).toBeInTheDocument()
    expect(p.getByText('Golfer 2')).toBeInTheDocument()
    expect(p.getByLabelText('4 out of 5 stars')).toBeInTheDocument()
    expect(GET).toHaveBeenCalledWith('/caddies/{id}', { params: { path: { id: 'c-ben' } } })
  })

  it('shows "No reviews yet" and hides a missing level', async () => {
    renderPage()
    const { panel } = await openProfile('Annika Sorenstam')
    const p = within(panel)
    expect(await p.findByText('No reviews yet')).toBeInTheDocument()
    expect(p.getByText('No bio yet.')).toBeInTheDocument()
    expect(p.getByText('No ratings yet')).toBeInTheDocument()
    expect(p.queryByText('Level')).not.toBeInTheDocument()
    expect(p.getByText('Rate').nextSibling).toHaveTextContent('—')
    expect(p.getByText('Birth date').nextSibling).toHaveTextContent('—')
    expect(p.getByText('Handicap').nextSibling).toHaveTextContent('—')
    expect(p.getByText('Trained at').nextSibling).toHaveTextContent('—')
  })

  it('pages through reviews with "Show more"', async () => {
    reviews['c-ben'] = Array.from({ length: 12 }, (_, i) => review(i + 1))
    renderPage()
    const { user, panel } = await openProfile('Ben Hogan')
    const p = within(panel)
    expect(await p.findByText('Golfer 10')).toBeInTheDocument()
    expect(p.queryByText('Golfer 11')).not.toBeInTheDocument()

    await user.click(p.getByRole('button', { name: 'Show more reviews' }))
    expect(await p.findByText('Golfer 12')).toBeInTheDocument()
    expect(p.queryByRole('button', { name: 'Show more reviews' })).not.toBeInTheDocument()
  })

  it('shows errors for the profile and the reviews', async () => {
    // 4xx so the query client doesn't retry.
    caddieFailure = { status: 403, body: { error: { code: 'forbidden', message: 'Boom' } } }
    reviewsFailure = { status: 403, body: { error: { code: 'forbidden', message: 'No reviews' } } }
    renderPage()
    const { panel } = await openProfile('Ben Hogan')
    const p = within(panel)
    // The roster row's copy of the profile still shows.
    expect(p.getByRole('heading', { name: 'Ben Hogan' })).toBeInTheDocument()
    expect(await p.findByText("Couldn't load reviews")).toBeInTheDocument()
    expect(p.getByText('No reviews')).toBeInTheDocument()

    reviewsFailure = null
    await userEvent.click(p.getByRole('button', { name: 'Try again' }))
    expect(await p.findByText('Read every putt.')).toBeInTheDocument()
  })

  it('closes with Esc and with the close button', async () => {
    renderPage()
    const { user } = await openProfile('Ben Hogan')
    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    const second = await openProfile('Ben Hogan')
    await second.user.click(within(second.panel).getByRole('button', { name: 'Close' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  it('removes the caddie from the panel after confirming, then closes', async () => {
    renderPage()
    const { user, panel } = await openProfile('Ben Hogan')
    await user.click(within(panel).getByRole('button', { name: 'Remove from roster' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Remove Ben Hogan?' })
    expect(PATCH).not.toHaveBeenCalled()
    await user.click(within(confirm).getByRole('button', { name: 'Remove' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(PATCH).toHaveBeenCalledWith('/clubs/me/affiliations/{id}', {
      params: { path: { id: 'aff-c-ben' } },
      body: { status: 'removed' },
    })
    await waitFor(() => {
      expect(within(screen.getByRole('table')).queryByText('Ben Hogan')).not.toBeInTheDocument()
    })
  })
})

describe('/roster?caddie=', () => {
  function renderRoute(path: string) {
    const history = createMemoryHistory({ initialEntries: [path] })
    const router = createAppRouter({ history })
    render(
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider
          router={router}
          context={{ auth: { status: 'signedIn', user: { uid: 'club', email: null } } }}
        />
      </QueryClientProvider>,
    )
    return router
  }

  it('reopens the panel from the URL and clears it on close', async () => {
    const router = renderRoute('/roster?caddie=c-ben')
    const panel = await screen.findByRole('dialog', { name: 'Ben Hogan' })
    expect(await within(panel).findByText('Read every putt.')).toBeInTheDocument()

    await userEvent.click(within(panel).getByRole('button', { name: 'Close' }))
    await waitFor(() => {
      expect(router.state.location.search).toEqual({})
    })
  })

  it('puts the clicked caddie in the URL', async () => {
    const router = renderRoute('/roster')
    await userEvent.click(await screen.findByText('Annika Sorenstam'))
    await screen.findByRole('dialog', { name: 'Annika Sorenstam' })
    expect(router.state.location.search).toEqual({ caddie: 'c-annika' })
  })
})
