import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { isAuthError } from '@/api/errors'
import { AuthContext, markSessionExpired, type AuthState } from './auth-context'
import * as firebaseAuth from './firebase-auth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null })
  // Read by the error watcher, so one expired session signs out once, not per failing query.
  const signedIn = useRef(false)

  useEffect(
    () =>
      firebaseAuth.subscribeToAuth((user) => {
        // Never show one account's cached data to the next.
        signedIn.current = user !== null
        queryClient.clear()
        setState(user ? { status: 'signedIn', user } : { status: 'signedOut', user: null })
      }),
    [queryClient],
  )

  const signOut = useCallback(async (options?: { expired?: boolean }) => {
    if (options?.expired) markSessionExpired()
    await firebaseAuth.signOut()
  }, [])

  // An expired or invalid token on any query or mutation → back to sign-in.
  useEffect(() => {
    const onError = (error: unknown) => {
      if (signedIn.current && isAuthError(error)) {
        signedIn.current = false
        void signOut({ expired: true })
      }
    }
    const unsubQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') onError(event.action.error)
    })
    const unsubMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') onError(event.action.error)
    })
    return () => {
      unsubQueries()
      unsubMutations()
    }
  }, [queryClient, signOut])

  const value = useMemo(() => ({ state, signIn: firebaseAuth.signIn, signOut }), [state, signOut])

  return <AuthContext value={value}>{children}</AuthContext>
}
