import { QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sessionKeys, type Club, type Me } from '@/api/session'
import { createQueryClient } from '@/lib/query-client'
import { clubRow, meResponse } from '@/test/fixtures'
import { SettingsPage } from './settings-page'

type Reply = { status: number; body?: unknown }

function respond(reply: Reply) {
  const ok = reply.status >= 200 && reply.status < 300
  return Promise.resolve({
    data: ok ? reply.body : undefined,
    error: ok ? undefined : reply.body,
    response: { ok, status: reply.status },
  })
}

// Fake API: one club, updated by PATCH.
let club: Club
let getError: Reply | null
let patchError: Reply | null

const GET = vi.fn(() => respond(getError ?? { status: 200, body: club }))
const PATCH = vi.fn((_path: string, init: { body: Partial<Club> }) => {
  if (patchError) return respond(patchError)
  club = { ...club, ...init.body }
  return respond({ status: 200, body: club })
})
vi.mock('@/api', () => ({
  api: {
    GET: () => GET(),
    PATCH: (path: string, init: { body: Partial<Club> }) => PATCH(path, init),
  },
}))

function renderPage() {
  const queryClient = createQueryClient()
  queryClient.setQueryData<Me>(sessionKeys.me, meResponse('club@example.test', { club }))
  render(
    <QueryClientProvider client={queryClient}>
      <SettingsPage />
    </QueryClientProvider>,
  )
  return queryClient
}

const firstTee = () => screen.findByLabelText('First tee time')
const lastTee = () => screen.getByLabelText('Last tee time')
const interval = () => screen.getByLabelText('Interval (minutes)')
const saveButton = () => screen.getByRole('button', { name: 'Save' })
const preview = () => screen.getByTestId('tee-times-preview')
const setTime = (input: HTMLElement, value: string) =>
  fireEvent.change(input, { target: { value } })

beforeEach(() => {
  club = clubRow()
  getError = null
  patchError = null
})

describe('Settings: tee times', () => {
  it('shows the current settings, the timezone, a preview and the new-bookings note', async () => {
    renderPage()

    expect(await firstTee()).toHaveValue('08:00')
    expect(lastTee()).toHaveValue('16:00')
    expect(interval()).toHaveValue('10')
    expect(screen.getByText(/Eastern Time \(America\/New_York\)/)).toBeInTheDocument()
    expect(preview()).toHaveTextContent('49 tee times a day, 8:00 AM to 4:00 PM')
    expect(screen.getByText(/Changes apply to new bookings only/)).toBeInTheDocument()
    expect(saveButton()).toBeDisabled()
  })

  it('updates the preview as you type, ending at the real final slot', async () => {
    renderPage()
    const user = userEvent.setup()
    await firstTee()

    await user.clear(interval())
    expect(preview()).toHaveTextContent('Enter valid tee times to see a preview.')
    await user.type(interval(), '7')
    expect(preview()).toHaveTextContent('69 tee times a day, 8:00 AM to 3:56 PM')
  })

  it('saves minutes with PATCH /clubs/me and updates the cached club', async () => {
    const queryClient = renderPage()
    const user = userEvent.setup()

    setTime(await firstTee(), '07:30')
    setTime(lastTee(), '17:15')
    await user.clear(interval())
    await user.type(interval(), '12')
    await user.click(saveButton())

    expect(await screen.findByText('Tee times saved.')).toBeInTheDocument()
    const saved = { firstTeeMinutes: 450, lastTeeMinutes: 1035, teeIntervalMinutes: 12 }
    expect(PATCH).toHaveBeenCalledExactlyOnceWith('/clubs/me', { body: saved })
    expect(queryClient.getQueryData(sessionKeys.myClub)).toMatchObject(saved)
    expect(queryClient.getQueryData<Me>(sessionKeys.me)?.club).toMatchObject(saved)
    expect(await firstTee()).toHaveValue('07:30')
    expect(saveButton()).toBeDisabled()

    // The confirmation goes away with the next edit.
    setTime(lastTee(), '17:00')
    await waitFor(() => {
      expect(screen.queryByText('Tee times saved.')).not.toBeInTheDocument()
    })
  })

  it('blocks invalid values, and clears the order error when the first tee is fixed', async () => {
    renderPage()
    const user = userEvent.setup()

    setTime(await firstTee(), '17:00')
    await user.clear(interval())
    await user.type(interval(), '61')
    await user.click(saveButton())

    expect(await screen.findByText("Last tee time can't be before the first")).toBeInTheDocument()
    expect(screen.getByText('Enter a whole number from 1 to 60')).toBeInTheDocument()
    expect(lastTee()).toHaveAttribute('aria-invalid', 'true')
    expect(PATCH).not.toHaveBeenCalled()

    setTime(await firstTee(), '09:00')
    await waitFor(() => {
      expect(screen.queryByText("Last tee time can't be before the first")).not.toBeInTheDocument()
    })
  })

  it('shows an API error in the form and keeps what was typed', async () => {
    patchError = {
      status: 422,
      body: {
        error: {
          code: 'last_tee_before_first_tee',
          message: 'The last tee time is before the first',
        },
      },
    }
    const queryClient = renderPage()
    const user = userEvent.setup()

    setTime(await firstTee(), '09:00')
    await user.click(saveButton())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The last tee time is before the first',
    )
    expect(await firstTee()).toHaveValue('09:00')
    expect(saveButton()).toBeEnabled()
    expect(queryClient.getQueryData<Club>(sessionKeys.myClub)?.firstTeeMinutes).toBe(480)
  })

  it('offers a retry when the club fails to load', async () => {
    getError = { status: 403, body: { error: { code: 'forbidden', message: 'Nope' } } }
    renderPage()
    const user = userEvent.setup()

    expect(await screen.findByText("Couldn't load settings")).toBeInTheDocument()
    getError = null
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await firstTee()).toHaveValue('08:00')
  })
})
