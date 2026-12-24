import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/lib/query-client'
import type { Affiliation, AffiliationStatus } from './affiliations'
import { RosterPage } from './roster-page'

// Fake condor-api: an in-memory list of affiliations behind GET and PATCH.
type Reply = { status: number; body?: unknown }
let store: Affiliation[] = []
let getFailure: Reply | null = null
let patchFailure: Reply | null = null

function reply({ status, body }: Reply) {
  const ok = status >= 200 && status < 300
  return Promise.resolve({
    data: ok ? body : undefined,
    error: ok ? undefined : body,
    response: { ok, status },
  })
}

const GET = vi.fn(
  (_path: string, init: { params: { query: { status: AffiliationStatus; offset: number } } }) => {
    if (getFailure) return reply(getFailure)
    const items = store.filter((a) => a.status === init.params.query.status)
    return reply({
      status: 200,
      body: { items, page: { limit: 100, offset: 0, nextOffset: null } },
    })
  },
)

const PATCH = vi.fn(
  (
    _path: string,
    init: { params: { path: { id: string } }; body: { status: 'approved' | 'removed' } },
  ) => {
    if (patchFailure) return reply(patchFailure)
    const row = store.find((a) => a.id === init.params.path.id)
    if (!row) return reply({ status: 404, body: { error: { code: 'not_found', message: 'Nope' } } })
    row.status = init.body.status
    return reply({ status: 200, body: row })
  },
)

vi.mock('@/api', () => ({
  api: {
    GET: (path: string, init: never) => GET(path, init),
    PATCH: (path: string, init: never) => PATCH(path, init),
  },
}))

let seq = 0
function affiliation(
  name: string,
  status: AffiliationStatus,
  overrides: {
    rating?: [number, number]
    rounds?: number
    rateCents?: number | null
    years?: number
    age?: number | null
    handicap?: number | null
    createdAt?: string
  } = {},
): Affiliation {
  seq += 1
  const [ratingAvg, ratingCount] = overrides.rating ?? [0, 0]
  return {
    id: `aff-${seq}`,
    caddieId: `caddie-${seq}`,
    clubId: 'club-1',
    status,
    level: null,
    suggestedRateCents: overrides.rateCents === undefined ? 10000 : overrides.rateCents,
    loopsCompleted: overrides.rounds ?? 0,
    createdAt: overrides.createdAt ?? '2026-11-01T12:00:00.000Z',
    updatedAt: '2026-11-01T12:00:00.000Z',
    caddie: {
      id: `caddie-${seq}`,
      name,
      photoUrl: null,
      bio: null,
      yearsExperience: overrides.years ?? 1,
      ratingAvg,
      ratingCount,
      status: 'active',
      birthDate: null,
      age: overrides.age ?? null,
      handicap: overrides.handicap ?? null,
      trainedAt: null,
    },
  }
}

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RosterPage />
    </QueryClientProvider>,
  )
}

/** Caddie names in table order. */
function names() {
  const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1)
  return rows.map((r) => r.querySelector('[data-slot="caddie-name"]')?.textContent)
}

beforeEach(() => {
  seq = 0
  getFailure = null
  patchFailure = null
  GET.mockClear()
  PATCH.mockClear()
  store = [
    affiliation('Ben Hogan', 'approved', {
      age: 52,
      handicap: -2.1,
      rating: [4.8, 12],
      rounds: 30,
      rateCents: 12000,
      years: 10,
    }),
    affiliation('Annika Sorenstam', 'approved', {
      handicap: 8.4,
      rating: [4.2, 5],
      rounds: 50,
      rateCents: null,
      years: 3,
    }),
    affiliation('Cal Pending', 'pending', { years: 2, createdAt: '2026-11-20T12:00:00.000Z' }),
    affiliation('Dot Removed', 'removed'),
  ]
})

describe('RosterPage', () => {
  it('lists approved caddies with their stats and a summary', async () => {
    renderPage()
    expect(screen.getByRole('status')).toHaveTextContent('Loading roster…')

    expect(await screen.findByText('2 caddies on your roster · 1 pending')).toBeInTheDocument()
    expect(names()).toEqual(['Annika Sorenstam', 'Ben Hogan'])

    const ben = screen.getByRole('row', { name: /Ben Hogan/ })
    expect(within(ben).getByText('4.8 (12)')).toBeInTheDocument()
    expect(within(ben).getByText('30')).toBeInTheDocument()
    expect(within(ben).getByText('$120')).toBeInTheDocument()
    expect(within(ben).getByText('10 yrs')).toBeInTheDocument()
    expect(within(ben).getByText('52')).toBeInTheDocument()
    expect(within(ben).getByText('+2.1')).toBeInTheDocument() // a plus handicap
    const annika = screen.getByRole('row', { name: /Annika/ })
    expect(within(annika).getByText('8.4')).toBeInTheDocument()
    // No rate and no age: a dash each.
    expect(within(annika).getAllByText('—')).toHaveLength(2)

    expect(screen.queryByText('Dot Removed')).not.toBeInTheDocument()
    expect(GET).toHaveBeenCalledWith('/clubs/me/affiliations', {
      params: { query: { status: 'approved', limit: 100, offset: 0 } },
    })
  })

  it('sorts by every column', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('table')

    const sortBy = (label: string) => user.click(screen.getByRole('button', { name: label }))

    // Numbers start high-to-low.
    await sortBy('Rating')
    expect(names()).toEqual(['Ben Hogan', 'Annika Sorenstam'])
    expect(screen.getByRole('columnheader', { name: /Rating/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
    await sortBy('Rounds')
    expect(names()).toEqual(['Annika Sorenstam', 'Ben Hogan'])
    await sortBy('Rounds')
    expect(names()).toEqual(['Ben Hogan', 'Annika Sorenstam'])
    await sortBy('Rate')
    expect(names()).toEqual(['Ben Hogan', 'Annika Sorenstam']) // no rate goes last
    await sortBy('Experience')
    expect(names()).toEqual(['Ben Hogan', 'Annika Sorenstam'])
    await sortBy('Age')
    expect(names()).toEqual(['Ben Hogan', 'Annika Sorenstam']) // no age goes last
    // Handicap starts low-to-high: +2.1 plays better than 8.4.
    await sortBy('Handicap')
    expect(names()).toEqual(['Ben Hogan', 'Annika Sorenstam'])
    expect(screen.getByRole('columnheader', { name: /Handicap/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
    await sortBy('Handicap')
    expect(names()).toEqual(['Annika Sorenstam', 'Ben Hogan'])
    await sortBy('Name')
    expect(names()).toEqual(['Annika Sorenstam', 'Ben Hogan'])
    await sortBy('Name')
    expect(names()).toEqual(['Ben Hogan', 'Annika Sorenstam'])
  })

  it('approving an application moves the caddie onto the roster', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('tab', { name: /Applications/ }))

    expect(names()).toEqual(['Cal Pending'])
    expect(screen.getByText('Nov 20, 2026')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Approve Cal Pending' }))

    expect(PATCH).toHaveBeenCalledWith('/clubs/me/affiliations/{id}', {
      params: { path: { id: 'aff-3' } },
      body: { status: 'approved' },
    })
    expect(await screen.findByText('No pending applications')).toBeInTheDocument()
    expect(screen.getByText('3 caddies on your roster · 0 pending')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /Roster/ }))
    expect(names()).toContain('Cal Pending')
  })

  it('declining an application removes it', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('tab', { name: /Applications/ }))
    await user.click(screen.getByRole('button', { name: 'Decline Cal Pending' }))

    expect(PATCH).toHaveBeenCalledWith('/clubs/me/affiliations/{id}', {
      params: { path: { id: 'aff-3' } },
      body: { status: 'removed' },
    })
    expect(await screen.findByText('No pending applications')).toBeInTheDocument()
    expect(screen.getByText('2 caddies on your roster · 0 pending')).toBeInTheDocument()
  })

  it('removes a caddie only after confirming', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('table')

    await user.click(screen.getByRole('button', { name: 'Remove Ben Hogan' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Remove Ben Hogan?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(PATCH).not.toHaveBeenCalled()
    expect(names()).toContain('Ben Hogan')

    await user.click(screen.getByRole('button', { name: 'Remove Ben Hogan' }))
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Remove' }),
    )
    expect(PATCH).toHaveBeenCalledWith('/clubs/me/affiliations/{id}', {
      params: { path: { id: 'aff-1' } },
      body: { status: 'removed' },
    })
    await waitFor(() => {
      expect(names()).toEqual(['Annika Sorenstam'])
    })
    expect(screen.getByText('1 caddie on your roster · 1 pending')).toBeInTheDocument()
  })

  it('shows the API error when an update fails', async () => {
    patchFailure = {
      status: 409,
      body: { error: { code: 'affiliation_removed', message: 'This caddie was removed' } },
    }
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('tab', { name: /Applications/ }))
    await user.click(screen.getByRole('button', { name: 'Approve Cal Pending' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't update the application: This caddie was removed",
    )
  })

  it('shows empty states', async () => {
    store = []
    const user = userEvent.setup()
    renderPage()
    expect(await screen.findByText('No caddies on your roster yet')).toBeInTheDocument()
    expect(screen.getByText('0 caddies on your roster · 0 pending')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /Applications/ }))
    expect(screen.getByText('No pending applications')).toBeInTheDocument()
  })

  it('shows an error with retry when loading fails', async () => {
    getFailure = { status: 403, body: { error: { code: 'forbidden', message: 'Not a club' } } }
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText("Couldn't load your roster")).toBeInTheDocument()
    expect(screen.getByText('Not a club')).toBeInTheDocument()

    getFailure = null
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('table')).toBeInTheDocument()
  })

  it('follows pagination to load every caddie', async () => {
    GET.mockImplementationOnce(() =>
      reply({
        status: 200,
        body: {
          items: [affiliation('Page One', 'approved')],
          page: { limit: 100, offset: 0, nextOffset: 100 },
        },
      }),
    )
    renderPage()
    await screen.findByRole('table')
    expect(names()).toContain('Page One')
    expect(names()).toContain('Ben Hogan')
    expect(GET).toHaveBeenCalledWith('/clubs/me/affiliations', {
      params: { query: { status: 'approved', limit: 100, offset: 100 } },
    })
  })
})
