import { createContext, useContext } from 'react'
import type { SessionUser } from './firebase-auth'

export type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'signedOut'; user: null }
  | { status: 'signedIn'; user: SessionUser }

export interface AuthContextValue {
  state: AuthState
  signIn: (email: string, password: string) => Promise<void>
  /** `expired: true` shows "Your session expired" on the sign-in page. */
  signOut: (options?: { expired?: boolean }) => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

const EXPIRED_KEY = 'condor:session-expired'

export function markSessionExpired(): void {
  sessionStorage.setItem(EXPIRED_KEY, '1')
}

/** Returns whether the last sign-out was a session expiry, and clears the flag. */
export function takeSessionExpired(): boolean {
  const expired = sessionStorage.getItem(EXPIRED_KEY) === '1'
  sessionStorage.removeItem(EXPIRED_KEY)
  return expired
}
