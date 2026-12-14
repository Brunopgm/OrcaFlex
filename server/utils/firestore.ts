import { deleteApp, getApps, initializeApp } from 'firebase-admin/app'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'

// Server-only Firestore access (ADR 0004). The browser never reaches Firestore:
// the rules deny all client access and only these server routes use the Admin SDK.
//
// Credentials come from Application Default Credentials (App Hosting service
// account, or GOOGLE_APPLICATION_CREDENTIALS locally). When FIRESTORE_EMULATOR_HOST
// is set, the Admin SDK talks to the local emulator instead and needs no credentials.

const APP_NAME = 'orcaflex'

export class FirestoreConfigError extends Error {
  override name = 'FirestoreConfigError'
}

/** Returns the Firestore instance for `projectId`, initialising the Admin app once. */
export function getFirestoreFor(projectId: string): Firestore {
  if (!projectId.trim()) {
    throw new FirestoreConfigError('Firebase project ID is not set (NUXT_FIREBASE_PROJECT_ID).')
  }

  const existing = getApps().find(app => app.name === APP_NAME)
  if (existing && existing.options.projectId !== projectId) {
    throw new FirestoreConfigError(
      `Firestore was already initialised for project "${existing.options.projectId}", not "${projectId}".`
    )
  }

  return getFirestore(existing ?? initializeApp({ projectId }, APP_NAME))
}

/** Firestore for the project in the private runtime config. Server routes call this. */
export function getDb(): Firestore {
  return getFirestoreFor(useRuntimeConfig().firebase.projectId)
}

/** Tears down the Admin app; for tests only. */
export async function resetFirestoreForTests(): Promise<void> {
  await Promise.all(getApps().filter(app => app.name === APP_NAME).map(app => deleteApp(app)))
}
