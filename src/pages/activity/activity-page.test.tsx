import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/lib/query-client'
import { clubRow } from '@/test/fixtures'
import { ActivityPage } from './activity-page'
import type { Affiliation, Booking } from './bookings'
import { addDays, localToday } from './dates'

// Fake API. GET /clubs/me/bookings answers per `date` from `bookingsByDay`.
type Reply = { status: number; body?: unknown }
type Opts = { params?: { path?: { id?: string }; query?: Record<string, unknown> }; body?: unknown }

let bookingsByDay: Record<string, Booking[]> = {}
let dayError: Reply | null = null
let affiliations: Affiliation[] = []
let postReplies: Record<string, Reply> = {}

function respond(reply: Reply) {
  const ok = reply.status >= 200 && reply.status < 300
  return Promise.resolve({
    data: ok ? reply.body : undefined,
    error: ok ? undefined : reply.body,
    response: { ok, status: reply.status },
  })
}

const GET = vi.fn((path: string, opts?: Opts) => {
  if (path === '/clubs/me') return respond({ status: 200, body: clubRow() })
  if (path === '/clubs/me/bookings') {
    if (dayError) return respond(dayError)
    const date = String(opts?.params?.query?.date)
    return respond({
      status: 200,
      body: {
        date,
        timezone: 'America/New_York',
        start: `${date}T05:00:00.000Z`,
        end: `${addDays(date, 1)}T05:00:00.000Z`,
        items: bookingsByDay[date] ?? [],
      },
    })
  }
  if (path === '/clubs/me/affiliations') {
    return respond({
      status: 200,
      body: { items: affiliations, page: { limit: 100, offset: 0, nextOffset: null } },
    })
  }
  return respond({ status: 404, body: { error: { code: 'not_found', message: 'Not found' } } })
})

const POST = vi.fn((path: string, opts?: Opts) => {
  const id = opts?.params?.path?.id ?? ''
  return respond(
    postReplies[path.replace('{id}', id)] ?? {
      status: 404,
      body: { error: { code: 'not_found', message: 'Not found' } },
    },
  )
})

vi.mock('@/api', () => ({
  api: {
    GET: (path: string, opts?: Opts) => GET(path, opts),
    POST: (path: string, opts?: Opts) => POST(path, opts),
  },
}))

// 2026-12-06 15:00 UTC = 10:00 in New York.
const NOW = new Date('2026-12-06T15:00:00.000Z')
const TODAY = localToday('America/New_York', NOW)

let seq = 0
function booking(overrides: Partial<Booking> & { day: string; time?: string }): Booking {
  const { day, time = '13:10:00', ...rest } = overrides
  seq += 1
  const id = `${String(seq).padStart(8, 'a')}-0000-4000-8000-000000000000`
  const teeTime = `${day}T${time}.000Z`
  return {
    id,
    clubId: clubRow().id,
    golferId: 'g1',
    caddieId: 'c1',
    teeTime,
    endsAt: teeTime,
    players: 2,
    status: 'confirmed',
    suggestedRateCents: 12000,
    notes: null,
    expiresAt: null,
    createdAt: teeTime,
    updatedAt: teeTime,
    club: { id: clubRow().id, name: 'Pine Valley', timezone: 'America/New_York', logoUrl: null },
    caddie: {
      id: 'c1',
      name: 'Sam Caddie',
      photoUrl: null,
      age: null,
      handicap: null,
      trainedAt: null,
    },
    golfer: { id: 'g1', name: 'Grace Golfer', photoUrl: null },
    ...rest,
  }
}

function affiliation(caddieId: string, name: string): Affiliation {
  return {
    id: `aff-${caddieId}`,
    caddieId,
    clubId: clubRow().id,
    status: 'approved',
    level: 'A',
    suggestedRateCents: 10000,
    loopsCompleted: 3,
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    caddie: {
      id: caddieId,
      name,
      photoUrl: null,
      bio: null,
      yearsExperience: 2,
      ratingAvg: 4.5,
      ratingCount: 2,
      birthDate: null,
      age: null,
      handicap: null,
      trainedAt: null,
      status: 'active',
    },
  }
}

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ActivityPage />
    </QueryClientProvider>,
  )
}

const rows = () => screen.getAllByRole('row').slice(1) // minus the header row
function row(i: number): HTMLElement {
  const r = rows()[i]
  if (!r) throw new Error(`no row ${i}`)
  return r
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  seq = 0
  bookingsByDay = {}
  dayError = null
  affiliations = []
  postReplies = {}
  GET.mockClear()
  POST.mockClear()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Activity page', () => {
  it('loads a day per request for the week either side of today', async () => {
    renderPage()
    expect(await screen.findByText('No upcoming bookings')).toBeInTheDocument()

    const dates = GET.mock.calls
      .filter(([path]) => path === '/clubs/me/bookings')
      .map(([, opts]) => opts?.params?.query?.date)
    expect(dates).toHaveLength(15)
    expect(dates[0]).toBe(addDays(TODAY, -7))
    expect(dates[14]).toBe(addDays(TODAY, 7))
    expect(screen.getByTestId('window-label')).toHaveTextContent('Nov 29 – Dec 13')
  })

  it('shows a loading state, then splits bookings into tabs with stats', async () => {
    bookingsByDay = {
      [TODAY]: [
        booking({ day: TODAY, time: '18:00:00', status: 'requested', suggestedRateCents: 8000 }),
        booking({ day: TODAY, time: '13:10:00', status: 'confirmed' }),
      ],
      [addDays(TODAY, -2)]: [
        booking({ day: addDays(TODAY, -2), status: 'completed' }),
        booking({ day: addDays(TODAY, -2), time: '14:00:00', status: 'no_show' }),
      ],
      [addDays(TODAY, 3)]: [booking({ day: addDays(TODAY, 3), status: 'cancelled' })],
    }
    renderPage()
    expect(screen.getByRole('status')).toBeInTheDocument()

    // Upcoming, earliest first, tee times in the club's timezone.
    await waitFor(() => {
      expect(rows()).toHaveLength(2)
    })
    expect(within(row(0)).getByText('Sun, Dec 6, 8:10 AM')).toBeInTheDocument()
    expect(within(row(0)).getByText('Confirmed')).toBeInTheDocument()
    expect(within(row(0)).getByText('Grace Golfer')).toBeInTheDocument()
    expect(within(row(0)).getByText('Sam Caddie')).toBeInTheDocument()
    expect(within(row(0)).getByText('$120')).toBeInTheDocument()
    expect(within(row(1)).getByText('Requested')).toBeInTheDocument()

    expect(screen.getByText('Upcoming rounds').nextSibling).toHaveTextContent('2')
    expect(screen.getByText('Cancellations', { selector: 'p' }).nextSibling).toHaveTextContent('2')
    expect(screen.getByText('Agreed upcoming').nextSibling).toHaveTextContent('$200')

    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: /Cancellations/ }))
    expect(rows().map((r) => within(r).getAllByRole('cell').at(5)?.textContent)).toEqual([
      'Cancelled',
      'No-show',
    ])

    await user.click(screen.getByRole('tab', { name: /Played/ }))
    expect(rows()).toHaveLength(1)
    expect(within(row(0)).getByText('Played')).toBeInTheDocument()
  })

  it('moves the window a week at a time', async () => {
    renderPage()
    const user = userEvent.setup()
    await screen.findByText('No upcoming bookings')

    await user.click(screen.getByRole('button', { name: 'Next week' }))
    await waitFor(() => {
      expect(screen.getByTestId('window-label')).toHaveTextContent('Dec 6 – Dec 20')
    })
    const dates = GET.mock.calls
      .filter(([path]) => path === '/clubs/me/bookings')
      .map(([, opts]) => opts?.params?.query?.date)
    // Only the 7 new days are fetched; the overlap is cached.
    expect(dates).toHaveLength(22)
    expect(dates).toContain(addDays(TODAY, 14))

    await user.click(screen.getByRole('button', { name: 'Today' }))
    expect(screen.getByTestId('window-label')).toHaveTextContent('Nov 29 – Dec 13')
  })

  it('shows the API error with a retry', async () => {
    dayError = { status: 500, body: { error: { code: 'internal', message: 'Database down' } } }
    renderPage()

    expect(
      await screen.findByText("Couldn't load bookings", {}, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(screen.getByText('Database down')).toBeInTheDocument()

    dayError = null
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No upcoming bookings')).toBeInTheDocument()
  })

  it('reassigns a booking to another approved caddie and refetches', async () => {
    const b = booking({ day: TODAY, status: 'confirmed' })
    bookingsByDay = { [TODAY]: [b] }
    affiliations = [affiliation('c1', 'Sam Caddie'), affiliation('c2', 'Alex Looper')]
    postReplies = {
      [`/bookings/${b.id}/reassign`]: {
        status: 200,
        body: {
          ...b,
          status: 'requested',
          caddieId: 'c2',
          caddie: { ...b.caddie, id: 'c2', name: 'Alex Looper' },
        },
      },
    }
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('row', { name: /Booking/ }))
    const dialog = await screen.findByRole('dialog')
    const select = await within(dialog).findByLabelText('Reassign to')
    // The current caddie isn't offered.
    expect(within(select).queryByText(/Sam Caddie/)).not.toBeInTheDocument()

    const before = GET.mock.calls.length
    bookingsByDay = {
      [TODAY]: [
        { ...b, status: 'requested', caddie: { ...b.caddie, id: 'c2', name: 'Alex Looper' } },
      ],
    }
    await user.selectOptions(select, 'c2')
    await user.click(within(dialog).getByRole('button', { name: 'Reassign' }))

    expect(await within(dialog).findByText(/Reassigned to Alex Looper/)).toBeInTheDocument()
    expect(POST).toHaveBeenCalledWith('/bookings/{id}/reassign', {
      params: { path: { id: b.id } },
      body: { caddieId: 'c2' },
    })
    expect(within(dialog).getByText('Requested')).toBeInTheDocument()
    // Invalidated: the days are fetched again.
    await waitFor(() => {
      expect(GET.mock.calls.length).toBeGreaterThan(before)
    })
  })

  it("shows the API's 409 message when reassign conflicts", async () => {
    const b = booking({ day: TODAY, status: 'confirmed' })
    bookingsByDay = { [TODAY]: [b] }
    affiliations = [affiliation('c2', 'Alex Looper')]
    postReplies = {
      [`/bookings/${b.id}/reassign`]: {
        status: 409,
        body: {
          error: { code: 'caddie_unavailable', message: 'Alex Looper is booked at that time' },
        },
      },
    }
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('row', { name: /Booking/ }))
    const dialog = await screen.findByRole('dialog')
    await user.selectOptions(await within(dialog).findByLabelText('Reassign to'), 'c2')
    await user.click(within(dialog).getByRole('button', { name: 'Reassign' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Alex Looper is booked at that time',
    )
  })

  it('marks a confirmed booking a no-show', async () => {
    const b = booking({ day: TODAY, time: '12:00:00', status: 'confirmed' })
    bookingsByDay = { [TODAY]: [b] }
    postReplies = {
      [`/bookings/${b.id}/no-show`]: { status: 200, body: { ...b, status: 'no_show' } },
    }
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('row', { name: /Booking/ }))
    const dialog = await screen.findByRole('dialog')
    bookingsByDay = { [TODAY]: [{ ...b, status: 'no_show' }] }
    await user.click(within(dialog).getByRole('button', { name: 'Mark no-show' }))

    expect(await within(dialog).findByText('Marked as a no-show.')).toBeInTheDocument()
    expect(POST).toHaveBeenCalledWith('/bookings/{id}/no-show', { params: { path: { id: b.id } } })
    // No further actions on a no-show.
    expect(within(dialog).queryByRole('button', { name: 'Mark no-show' })).not.toBeInTheDocument()
    expect(within(dialog).queryByLabelText('Reassign to')).not.toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => {
      expect(screen.getByText('Cancellations', { selector: 'p' }).nextSibling).toHaveTextContent(
        '1',
      )
    })
  })

  it('offers no actions on a played booking', async () => {
    bookingsByDay = {
      [addDays(TODAY, -1)]: [booking({ day: addDays(TODAY, -1), status: 'completed' })],
    }
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('tab', { name: /Played/ }))
    await user.click(screen.getByRole('row', { name: /Booking/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByRole('button', { name: 'Mark no-show' })).not.toBeInTheDocument()
    expect(within(dialog).queryByLabelText('Reassign to')).not.toBeInTheDocument()
    expect(GET).not.toHaveBeenCalledWith('/clubs/me/affiliations', expect.anything())
  })
})
