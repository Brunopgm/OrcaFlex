import { cert, deleteApp, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getAuth, type Auth } from 'firebase-admin/auth'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import { FirestoreConfigError } from '../config-error'
import { parseServiceAccount } from './service-account'

export { FirestoreConfigError }

// Server-only Firestore access (ADR 0004). The browser never reaches Firestore:
// the rules deny all client access and only these server routes use the Admin SDK.
//
// Credentials (ADR 0006): on Vercel, a service-account key in NUXT_FIREBASE_SERVICE_ACCOUNT
// (a Sensitive environment variable, never in the repo). Without it, Application Default
// Credentials (GOOGLE_APPLICATION_CREDENTIALS with a key file outside the repo). When
// FIRESTORE_EMULATOR_HOST is set, the Admin SDK talks to the local emulator and needs none.
// Sign-in tokens are checked with the same Admin app (FIREBASE_AUTH_EMULATOR_HOST: Auth emulator).

const APP_NAME = 'orcaflex'

/**
 * The Admin app for `projectId`, initialised once and shared by Firestore and Auth.
 * `serviceAccount`: the raw NUXT_FIREBASE_SERVICE_ACCOUNT value ('' = Application Default Credentials).
 */
function adminApp(projectId: string, serviceAccount = ''): App {
  if (!projectId.trim()) {
    throw new FirestoreConfigError('Firebase project ID is not set (NUXT_FIREBASE_PROJECT_ID).')
  }
  const key = parseServiceAccount(serviceAccount)
  if (key && key.projectId !== projectId) {
    throw new FirestoreConfigError(
      `NUXT_FIREBASE_SERVICE_ACCOUNT belongs to another project, not "${projectId}" (NUXT_FIREBASE_PROJECT_ID).`
    )
  }

  const existing = getApps().find(app => app.name === APP_NAME)
  if (existing && existing.options.projectId !== projectId) {
    throw new FirestoreConfigError(
      `Firestore was already initialised for project "${existing.options.projectId}", not "${projectId}".`
    )
  }

  return existing ?? initializeApp(key ? { projectId, credential: cert(key) } : { projectId }, APP_NAME)
}

/** Returns the Firestore instance for `projectId`, initialising the Admin app once. */
export function getFirestoreFor(projectId: string, serviceAccount?: string): Firestore {
  return getFirestore(adminApp(projectId, serviceAccount))
}

/** Firebase Auth (Admin) for `projectId`: verifies sign-in tokens issued for that project. */
export function getAuthFor(projectId: string, serviceAccount?: string): Auth {
  return getAuth(adminApp(projectId, serviceAccount))
}

/** Firestore for the project in the private runtime config. Server routes call this. */
export function getDb(): Firestore {
  const { projectId, serviceAccount } = useRuntimeConfig().firebase
  return getFirestoreFor(projectId, serviceAccount)
}

/** Auth for the project in the private runtime config. The API sign-in check calls this. */
export function getAdminAuth(): Auth {
  const { projectId, serviceAccount } = useRuntimeConfig().firebase
  return getAuthFor(projectId, serviceAccount)
}

/** Tears down the Admin app; for tests only. */
export async function resetFirestoreForTests(): Promise<void> {
  await Promise.all(getApps().filter(app => app.name === APP_NAME).map(app => deleteApp(app)))
}
