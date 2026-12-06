/** Maps Firebase Auth error codes to something a caddie master can act on. */
export function signInErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/invalid-email':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'Email or password is incorrect.'
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact Condor support.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a few minutes and try again.'
    case 'auth/network-request-failed':
      return "Can't reach the sign-in service. Check your connection."
    default:
      return "Couldn't sign in. Try again."
  }
}
