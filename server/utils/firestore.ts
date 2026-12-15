import { deleteApp, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getAuth, type Auth } from 'firebase-admin/auth'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'

// Server-only Firestore access (ADR 0004). The browser never reaches Firestore:
// the rules deny all client access and only these server routes use the Admin SDK.
//
// Credentials come from Application Default Credentials (App Hosting service
// account, or GOOGLE_APPLICATION_CREDENTIALS locally). When FIRESTORE_EMULATOR_HOST
// is set, the Admin SDK talks to the local emulator instead and needs no credentials.
// Sign-in tokens are checked with the same Admin app (FIREBASE_AUTH_EMULATOR_HOST: Auth emulator).

const APP_NAME = 'orcaflex'

export class FirestoreConfigError extends Error {
  override name = 'FirestoreConfigError'
}

/** The Admin app for `projectId`, initialised once and shared by Firestore and Auth. */
function adminApp(projectId: string): App {
  if (!projectId.trim()) {
    throw new FirestoreConfigError('Firebase project ID is not set (NUXT_FIREBASE_PROJECT_ID).')
  }

  const existing = getApps().find(app => app.name === APP_NAME)
  if (existing && existing.options.projectId !== projectId) {
    throw new FirestoreConfigError(
      `Firestore was already initialised for project "${existing.options.projectId}", not "${projectId}".`
    )
  }

  return existing ?? initializeApp({ projectId }, APP_NAME)
}

/** Returns the Firestore instance for `projectId`, initialising the Admin app once. */
export function getFirestoreFor(projectId: string): Firestore {
  return getFirestore(adminApp(projectId))
}

/** Firebase Auth (Admin) for `projectId`: verifies sign-in tokens issued for that project. */
export function getAuthFor(projectId: string): Auth {
  return getAuth(adminApp(projectId))
}

/** Firestore for the project in the private runtime config. Server routes call this. */
export function getDb(): Firestore {
  return getFirestoreFor(useRuntimeConfig().firebase.projectId)
}

/** Auth for the project in the private runtime config. The API sign-in check calls this. */
export function getAdminAuth(): Auth {
  return getAuthFor(useRuntimeConfig().firebase.projectId)
}

/** Tears down the Admin app; for tests only. */
export async function resetFirestoreForTests(): Promise<void> {
  await Promise.all(getApps().filter(app => app.name === APP_NAME).map(app => deleteApp(app)))
}
