import { browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth'

/** The signed-in person, as Google reports them. Shown as text only, never as HTML. */
export interface SignedInUser {
  name: string
  email: string
}

/** Why sign-in did not finish: the popup was closed or blocked, or anything else. */
export type SignInFailure = 'cancelled' | 'failed'

/** Sign-in state and actions (Firebase Auth, Google only). State is set by `plugins/firebase.client.ts`. */
export function useAuth() {
  const nuxtApp = useNuxtApp()
  const user = useState<SignedInUser | null>('auth-user', () => null)

  /** Waits until Firebase has restored the previous session, if any. */
  function waitUntilReady(): Promise<void> {
    return nuxtApp.$authReady
  }

  /** Opens Google's sign-in popup. Returns undefined when signed in, or why it failed. */
  async function signInWithGoogle(): Promise<SignInFailure | undefined> {
    const auth = nuxtApp.$auth
    if (!auth) return 'failed'
    try {
      await signInWithPopup(auth, new GoogleAuthProvider(), browserPopupRedirectResolver)
      return undefined
    }
    catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : 'unknown'
      // Only the error code: never tokens or account details.
      console.warn('[auth] sign-in failed:', code)
      const cancelled = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/popup-blocked']
      return cancelled.includes(code) ? 'cancelled' : 'failed'
    }
  }

  /**
   * Erases the quote being built on this device and its backup copy (they can hold a customer's
   * personal data), signs out and reloads on the login page, so nothing of this person stays in
   * memory. Blocked storage cannot be erased; it also could not have kept anything.
   */
  async function signOut(): Promise<void> {
    await nuxtApp.$draftStore.erase()
    if (nuxtApp.$auth) await firebaseSignOut(nuxtApp.$auth)
    reloadNuxtApp({ path: '/login', force: true })
  }

  /** A current ID token for the API (Firebase refreshes it when needed), or undefined when signed out. */
  async function idToken(): Promise<string | undefined> {
    return nuxtApp.$auth?.currentUser?.getIdToken()
  }

  return { user, waitUntilReady, signInWithGoogle, signOut, idToken }
}
