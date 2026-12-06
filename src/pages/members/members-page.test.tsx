import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createQueryClient } from '@/lib/query-client'
import { clubRow } from '@/test/fixtures'
import { MembersPage } from './members-page'
import type { Membership, MembershipStatus } from './memberships'

type Reply = { status: number; body?: unknown }
type Init = { params?: { query?: { status?: MembershipStatus; offset?: number } } }
type PatchInit = { params: { path: { id: string } }; body: { status: string } }

function respond(reply: Reply) {
  const ok = reply.status >= 200 && reply.status < 300
  return Promise.resolve({
    data: ok ? reply.body : undefined,
    error: ok ? undefined : reply.body,
    response: { ok, status: reply.status },
  })
}

// Fake API: an in-memory list of memberships, filtered by ?status.
let memberships: Membership[] = []
let listError: Reply | null = null
let patchError: Reply | null = null

const GET = vi.fn((path: string, init?: Init) => {
  if (path === '/clubs/me') return respond({ status: 200, body: clubRow({ timezone: 'UTC' }) })
  if (path === '/clubs/me/memberships') {
    if (listError) return respond(listError)
    const status = init?.params?.query?.status
    return respond({
      status: 200,
      body: {
        items: memberships.filter((m) => !status || m.status === status),
        page: { limit: 50, offset: 0, nextOffset: null },
      },
    })
  }
  return respond({ status: 404, body: { error: { code: 'not_found', message: 'Not found' } } })
})

const PATCH = vi.fn((_path: string, init: PatchInit) => {
  if (patchError) return respond(patchError)
  const m = memberships.find((x) => x.id === init.params.path.id)
  if (!m) return respond({ status: 404, body: { error: { code: 'membership_not_found' } } })
  m.status = init.body.status as MembershipStatus
  return respond({ status: 200, body: m })
})

vi.mock('@/api', () => ({
  api: {
    GET: (path: string, init?: Init) => GET(path, init),
    PATCH: (path: string, init: PatchInit) => PATCH(path, init),
  },
}))

let seq = 0
function membership(name: string, overrides: Partial<Membership> = {}): Membership {
  seq += 1
  const id = `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`
  return {
    id,
    golferId: `golfer-${id}`,
    clubId: clubRow().id,
    role: 'member',
    memberNumber: null,
    status: 'pending',
    createdAt: '2026-11-20T15:00:00.000Z',
    updatedAt: '2026-11-20T15:00:00.000Z',
    golfer: { id: `golfer-${id}`, name, handicap: null, photoUrl: null },
    ...overrides,
  }
}

function renderPage() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MembersPage />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  memberships = []
  listError = null
  patchError = null
})

describe('Pending tab', () => {
  it('lists pending requests with name, member number, role and requested date', async () => {
    memberships = [
      membership('Ada Lovelace', { memberNumber: 'A-104' }),
      membership('Grace Hopper', { role: 'guest' }),
      membership('Already In', { status: 'active' }),
    ]
    renderPage()

    const row = (await screen.findByText('Ada Lovelace')).closest('tr')
    expect(row).not.toBeNull()
    expect(within(row as HTMLElement).getByText('A-104')).toBeInTheDocument()
    expect(within(row as HTMLElement).getByText('Nov 20, 2026')).toBeInTheDocument()
    expect(screen.getByText('Grace Hopper')).toBeInTheDocument()
    expect(screen.getByText('guest')).toBeInTheDocument()
    expect(screen.queryByText('Already In')).not.toBeInTheDocument()
    expect(screen.getByLabelText('2 pending')).toBeInTheDocument()
    expect(GET).toHaveBeenCalledWith(
      '/clubs/me/memberships',
      expect.objectContaining({ params: { query: { status: 'pending', limit: 50, offset: 0 } } }),
    )
  })

  it('approves a request, then refetches so it moves to Members', async () => {
    memberships = [membership('Ada Lovelace')]
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Approve Ada Lovelace' }))

    expect(PATCH).toHaveBeenCalledWith('/clubs/me/memberships/{id}', {
      params: { path: { id: memberships[0]?.id } },
      body: { status: 'active' },
    })
    expect(await screen.findByText('No pending requests')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Members' }))
    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
  })

  it('declines a request by revoking it', async () => {
    memberships = [membership('Ada Lovelace')]
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Decline Ada Lovelace' }))

    expect(PATCH).toHaveBeenCalledWith('/clubs/me/memberships/{id}', {
      params: { path: { id: memberships[0]?.id } },
      body: { status: 'revoked' },
    })
    expect(await screen.findByText('No pending requests')).toBeInTheDocument()
  })

  it('shows the API error when an approval fails', async () => {
    memberships = [membership('Ada Lovelace')]
    patchError = {
      status: 409,
      body: { error: { code: 'invalid_membership_transition', message: 'Already revoked' } },
    }
    renderPage()
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Approve Ada Lovelace' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Already revoked')
  })

  it('shows an empty state', async () => {
    renderPage()
    expect(await screen.findByText('No pending requests')).toBeInTheDocument()
  })

  it('shows an error state with retry', async () => {
    listError = { status: 403, body: { error: { code: 'forbidden', message: 'Not allowed' } } }
    renderPage()
    const user = userEvent.setup()

    expect(await screen.findByText("Couldn't load requests")).toBeInTheDocument()
    expect(screen.getByText('Not allowed')).toBeInTheDocument()

    listError = null
    memberships = [membership('Ada Lovelace')]
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Ada Lovelace')).toBeInTheDocument()
  })
})

describe('Members tab', () => {
  it('lists active members and revokes one after confirming', async () => {
    memberships = [
      membership('Ada Lovelace', {
        status: 'active',
        memberNumber: 'A-104',
        golfer: { id: 'g1', name: 'Ada Lovelace', handicap: 7.2, photoUrl: null },
      }),
    ]
    renderPage()
    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: 'Members' }))

    expect(await screen.findByText('A-104')).toBeInTheDocument()
    expect(screen.getByText('7.2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Revoke Ada Lovelace' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Revoke Ada Lovelace?')).toBeInTheDocument()

    // Cancel does nothing.
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(PATCH).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Revoke Ada Lovelace' }))
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Revoke' }),
    )

    expect(PATCH).toHaveBeenCalledWith('/clubs/me/memberships/{id}', {
      params: { path: { id: memberships[0]?.id } },
      body: { status: 'revoked' },
    })
    expect(await screen.findByText('No members yet')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps the dialog open and shows the error when revoking fails', async () => {
    memberships = [membership('Ada Lovelace', { status: 'active' })]
    patchError = { status: 500, body: { error: { code: 'internal', message: 'Server error' } } }
    renderPage()
    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: 'Members' }))
    await user.click(await screen.findByRole('button', { name: 'Revoke Ada Lovelace' }))
    const dialog = await screen.findByRole('dialog')

    await user.click(within(dialog).getByRole('button', { name: 'Revoke' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Server error')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('shows an empty state', async () => {
    renderPage()
    const user = userEvent.setup()
    await user.click(screen.getByRole('tab', { name: 'Members' }))
    expect(await screen.findByText('No members yet')).toBeInTheDocument()
  })
})
