import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory } from '@tanstack/react-router'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '@/app'
import { AuthProvider } from '@/auth/auth-provider'
import type { SessionUser } from '@/auth/firebase-auth'
import { createQueryClient } from '@/lib/query-client'
import { createAppRouter } from '@/router'
import { clubRow, meResponse } from '@/test/fixtures'

// Fake Firebase Auth: holds the "current user" and notifies the subscriber,
// like onAuthStateChanged (which fires once on subscribe, then on each change).
const fakeAuth = vi.hoisted(() => {
  let current: SessionUser | null = null
  let listener: ((user: SessionUser | null) => void) | null = null
  return {
    reset(user: SessionUser | null) {
      current = user
      listener = null
    },
    emit(user: SessionUser | null) {
      current = user
      listener?.(user)
    },
    subscribe(cb: (user: SessionUser | null) => void) {
      listener = cb
      cb(current)
      return () => {
        if (listener === cb) listener = null
      }
    },
  }
})

const signIn = vi.fn<(email: string, password: string) => Promise<void>>()
const signOut = vi.fn<() => Promise<void>>()

vi.mock('@/auth/firebase-auth', () => ({
  subscribeToAuth: (cb: (user: SessionUser | null) => void) => fakeAuth.subscribe(cb),
  signIn: (email: string, password: string) => signIn(email, password),
  signOut: () => signOut(),
}))

// Fake API: path -> { status, body }.
type Reply = { status: number; body?: unknown }
let replies: Record<string, Reply> = {}
const GET = vi.fn((path: string) => {
  const reply = replies[path] ?? {
    status: 404,
    body: { error: { code: 'not_found', message: 'Not found' } },
  }
  const ok = reply.status >= 200 && reply.status < 300
  return Promise.resolve({
    data: ok ? reply.body : undefined,
    error: ok ? undefined : reply.body,
    response: { ok, status: reply.status },
  })
})
vi.mock('@/api', () => ({ api: { GET: (path: string) => GET(path) } }))

const CLUB_USER: SessionUser = { uid: 'club_abc', email: 'caddiemaster@pinevalley.test' }
const GOLFER_USER: SessionUser = { uid: 'golfer1', email: 'golfer@example.test' }

function clubReplies(name = 'Pine Valley Golf Club') {
  replies = {
    '/me': {
      status: 200,
      body: meResponse(CLUB_USER.email ?? '', { club: clubRow({ name }), roles: ['club'] }),
    },
    '/clubs/me': { status: 200, body: clubRow({ name }) },
  }
}

function renderApp(path: string) {
  const history = createMemoryHistory({ initialEntries: [path] })
  const router = createAppRouter({ history })
  const queryClient = createQueryClient()
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  )
  return { router, history }
}

const pathname = (router: ReturnType<typeof createAppRouter>) => router.state.location.pathname

beforeEach(() => {
  sessionStorage.clear()
  replies = {}
  fakeAuth.reset(null)
  signIn.mockReset().mockResolvedValue(undefined)
  signOut.mockReset().mockImplementation(() => {
    fakeAuth.emit(null)
    return Promise.resolve()
  })
})

describe('signed out', () => {
  it('sends a protected page to sign-in and remembers where it was going', async () => {
    const { router } = renderApp('/activity')

    expect(await screen.findByRole('heading', { name: 'Club administration' })).toBeInTheDocument()
    expect(pathname(router)).toBe('/sign-in')
    expect(router.state.location.search).toEqual({ redirect: '/activity' })
    expect(GET).not.toHaveBeenCalled()
  })

  it('signs in with email and password, then lands on the page it was going to', async () => {
    clubReplies()
    signIn.mockImplementation(() => {
      fakeAuth.emit(CLUB_USER)
      return Promise.resolve()
    })
    const { router } = renderApp('/activity')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Email'), 'caddiemaster@pinevalley.test')
    await user.type(screen.getByLabelText('Password'), 's3cret-pass')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(signIn).toHaveBeenCalledWith('caddiemaster@pinevalley.test', 's3cret-pass')
    expect(await screen.findByRole('heading', { name: 'Activity' })).toBeInTheDocument()
    expect(pathname(router)).toBe('/activity')
  })

  it('shows a clear message for a wrong password', async () => {
    signIn.mockRejectedValue(Object.assign(new Error('x'), { code: 'auth/invalid-credential' }))
    renderApp('/sign-in')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Email'), 'caddiemaster@pinevalley.test')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
  })

  it('validates the form before calling Firebase', async () => {
    renderApp('/sign-in')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Email'), 'not-an-email')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument()
    expect(screen.getByText('Enter your password')).toBeInTheDocument()
    expect(signIn).not.toHaveBeenCalled()
  })

  it('ignores an off-site redirect after sign-in', async () => {
    clubReplies()
    signIn.mockImplementation(() => {
      fakeAuth.emit(CLUB_USER)
      return Promise.resolve()
    })
    const { router } = renderApp('/sign-in?redirect=%2F%2Fevil.example')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Email'), 'caddiemaster@pinevalley.test')
    await user.type(screen.getByLabelText('Password'), 's3cret-pass')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('heading', { name: 'Roster' })).toBeInTheDocument()
    expect(pathname(router)).toBe('/roster')
  })
})

describe('signed in as a club', () => {
  beforeEach(() => {
    fakeAuth.reset(CLUB_USER)
    clubReplies('Any Club CC')
  })

  it('lands on Roster and shows the club name and email in the top bar', async () => {
    const { router } = renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Roster' })).toBeInTheDocument()
    expect(pathname(router)).toBe('/roster')
    const header = screen.getByRole('banner')
    await waitFor(() => {
      expect(within(header).getByTestId('club-name')).toHaveTextContent('Any Club CC')
    })
    expect(within(header).getByTestId('user-email')).toHaveTextContent(
      'caddiemaster@pinevalley.test',
    )
    expect(GET).toHaveBeenCalledWith('/me')
    expect(GET).toHaveBeenCalledWith('/clubs/me')
  })

  it('navigates between Roster, Members, Activity and Settings; Events is hidden', async () => {
    const { router } = renderApp('/roster')
    const user = userEvent.setup()
    const nav = await screen.findByRole('navigation', { name: 'Sections' })

    expect(
      within(nav)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Roster', 'Members', 'Activity', 'Settings'])
    expect(within(nav).getByRole('link', { name: 'Roster' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await user.click(within(nav).getByRole('link', { name: 'Members' }))
    expect(await screen.findByRole('heading', { name: 'Members' })).toBeInTheDocument()
    expect(pathname(router)).toBe('/members')
    expect(within(nav).getByRole('link', { name: 'Members' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await user.click(within(nav).getByRole('link', { name: 'Activity' }))
    expect(await screen.findByRole('heading', { name: 'Activity' })).toBeInTheDocument()
    expect(pathname(router)).toBe('/activity')

    await user.click(within(nav).getByRole('link', { name: 'Settings' }))
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(pathname(router)).toBe('/settings')
  })

  it('keeps the session on a fresh load of a deep link (refresh)', async () => {
    const { router } = renderApp('/members')
    expect(await screen.findByRole('heading', { name: 'Members' })).toBeInTheDocument()
    expect(pathname(router)).toBe('/members')
  })

  it('redirects /sign-in to Roster when already signed in', async () => {
    const { router } = renderApp('/sign-in')
    expect(await screen.findByRole('heading', { name: 'Roster' })).toBeInTheDocument()
    expect(pathname(router)).toBe('/roster')
  })

  it('signs out from the top bar back to sign-in', async () => {
    const { router } = renderApp('/roster')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(signOut).toHaveBeenCalledOnce()
    expect(await screen.findByRole('heading', { name: 'Club administration' })).toBeInTheDocument()
    expect(pathname(router)).toBe('/sign-in')
    expect(screen.queryByText(/session expired/i)).not.toBeInTheDocument()
  })

  it('shows a not-found page inside the app for an unknown path', async () => {
    renderApp('/nope')
    expect(await screen.findByText('Page not found')).toBeInTheDocument()
  })
})

describe('signed in without a club profile', () => {
  it('refuses a golfer login with a clear message and a sign-out button', async () => {
    fakeAuth.reset(GOLFER_USER)
    replies = {
      '/me': {
        status: 200,
        body: meResponse(GOLFER_USER.email ?? '', { roles: ['golfer'], golfer: null }),
      },
    }
    const { router } = renderApp('/roster')
    const user = userEvent.setup()

    expect(
      await screen.findByRole('heading', { name: "This account isn't a club admin" }),
    ).toBeInTheDocument()
    expect(screen.getByText('golfer@example.test')).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(GET).not.toHaveBeenCalledWith('/clubs/me')

    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Club administration' })).toBeInTheDocument()
    expect(pathname(router)).toBe('/sign-in')
  })
})

describe('expired or invalid session', () => {
  it('goes back to sign-in with a notice when the API returns 401', async () => {
    fakeAuth.reset(CLUB_USER)
    replies = {
      '/me': {
        status: 401,
        body: { error: { code: 'unauthenticated', message: 'Token expired' } },
      },
    }
    const { router } = renderApp('/activity')

    expect(await screen.findByText('Your session expired. Sign in again.')).toBeInTheDocument()
    expect(signOut).toHaveBeenCalledOnce()
    expect(pathname(router)).toBe('/sign-in')
    expect(router.state.location.search).toEqual({ redirect: '/activity' })
  })

  it('goes back to sign-in when Firebase cannot refresh the token', async () => {
    fakeAuth.reset(CLUB_USER)
    GET.mockImplementationOnce(() =>
      Promise.reject(Object.assign(new Error('revoked'), { code: 'auth/user-token-expired' })),
    )
    renderApp('/roster')

    expect(await screen.findByText('Your session expired. Sign in again.')).toBeInTheDocument()
    expect(signOut).toHaveBeenCalledOnce()
  })
})

describe('API errors', () => {
  it('shows an error with retry when /me fails, and recovers', async () => {
    fakeAuth.reset(CLUB_USER)
    replies = {
      '/me': { status: 403, body: { error: { code: 'forbidden', message: 'Nope' } } },
    }
    renderApp('/roster')
    const user = userEvent.setup()

    expect(await screen.findByText("Couldn't load your account")).toBeInTheDocument()
    expect(screen.getByText('Nope')).toBeInTheDocument()
    expect(signOut).not.toHaveBeenCalled()

    clubReplies()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Roster' })).toBeInTheDocument()
  })
})

describe('auth loading', () => {
  it('shows a loader until Firebase reports the session', async () => {
    // Don't fire on subscribe: Firebase is still restoring the session.
    const subscribe = vi.spyOn(fakeAuth, 'subscribe').mockImplementation(() => () => undefined)
    renderApp('/roster')
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    expect(subscribe).toHaveBeenCalled()
    await act(() => Promise.resolve())
    expect(screen.queryByRole('heading', { name: 'Club administration' })).not.toBeInTheDocument()
  })
})
