import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth'
import { auth } from '@/lib/firebase'

/**
 * The few Firebase Auth calls the app makes, in one module so tests can mock
 * it (`vi.mock('@/auth/firebase-auth')`) without loading the Firebase SDK.
 * Firebase keeps the session in IndexedDB (browserLocalPersistence, the web
 * default), so a page refresh stays signed in.
 */
export interface SessionUser {
  uid: string
  email: string | null
}

export function subscribeToAuth(onChange: (user: SessionUser | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => {
    onChange(user ? { uid: user.uid, email: user.email } : null)
  })
}

export async function signIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, email, password)
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(auth)
}
