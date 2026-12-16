import { initializeApp } from 'firebase/app'
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, type Auth } from 'firebase/auth'
import type { SignedInUser } from '~/composables/useAuth'

/**
 * Firebase Authentication in the browser (docs/features/03c-screens-on-api-and-login.md): Google
 * sign-in only. The browser never talks to Firestore; it only gets an ID token that the server
 * checks on every /api request. `$authReady` resolves once Firebase has restored (or not) the
 * previous session, so the route guard never shows the login page to a signed-in user.
 */
export default defineNuxtPlugin({
  name: 'firebase',
  setup(nuxtApp) {
    const config = useRuntimeConfig().public.firebase
    const user = useState<SignedInUser | null>('auth-user', () => null)
    let auth: Auth | undefined
    let markReady!: () => void
    const authReady = new Promise<void>(resolve => (markReady = resolve))

    if (config.apiKey && config.projectId) {
      const app = initializeApp({
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        appId: config.appId
      })
      // No popup resolver here: it would load Google's helper scripts (apis.google.com) on every
      // page. useAuth passes it only when the person presses "Entrar com Google".
      auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })
      auth.languageCode = 'pt-BR'
      if (config.authEmulatorHost) {
        connectAuthEmulator(auth, `http://${config.authEmulatorHost}`, { disableWarnings: true })
      }

      let restored = false
      onAuthStateChanged(auth, (current) => {
        const wasSignedIn = user.value !== null
        user.value = current ? { name: current.displayName ?? '', email: current.email ?? '' } : null
        if (!restored) {
          restored = true
          markReady()
        }
        // Signed out here or in another tab, or the session ended: erase the quote being built on
        // this device (it can hold a customer's details) and start over from the login page, with
        // nothing of the previous user left in memory.
        else if (wasSignedIn && !current) {
          const erased = nuxtApp.$draftStore?.erase() ?? Promise.resolve()
          erased.finally(() => reloadNuxtApp({ path: '/login', force: true }))
        }
      })
    }
    else {
      // Without the web config nobody can sign in: the login page shows its generic failure.
      console.error('[auth] Firebase web config is missing (NUXT_PUBLIC_FIREBASE_*).')
      markReady()
    }

    return { provide: { auth, authReady } }
  }
})
