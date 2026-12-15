import { Firestore as CloudFirestore } from '@google-cloud/firestore'
import { IdentityPoolClient } from 'google-auth-library'
import { deleteApp, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getAuth, type Auth } from 'firebase-admin/auth'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import { FirestoreConfigError } from '../config-error'
import { activeFederation, federationClientOptions, type FederationConfig } from './federation'
import { vercelOidcToken } from './vercel-oidc'

export { FirestoreConfigError }

// Server-only Firestore access (ADR 0004). The browser never reaches Firestore:
// the rules deny all client access and only these server routes use the Admin SDK.
//
// Credentials (ADR 0006): on Vercel, Workload Identity Federation. Vercel's short-lived OIDC
// token is exchanged for access as a service account; no key exists (the organisation forbids
// them). The Admin SDK's Firestore accepts only a key or Application Default Credentials, so the
// federated Firestore client is built from @google-cloud/firestore (the library the Admin SDK
// wraps, same types). Without federation settings: Application Default Credentials
// (GOOGLE_APPLICATION_CREDENTIALS locally). FIRESTORE_EMULATOR_HOST: the local emulator, no credentials.
// Checking sign-in tokens needs no credentials, only the project ID.
// Sign-in tokens are checked with the same Admin app (FIREBASE_AUTH_EMULATOR_HOST: Auth emulator).

const APP_NAME = 'orcaflex'

let federated: { projectId: string, db: CloudFirestore } | undefined
let warnedAboutFederation = false

/** Logs the off-Vercel federation warning once per server, not on every request. */
function once(message: string): void {
  if (warnedAboutFederation) return
  warnedAboutFederation = true
  console.warn(message)
}

function requireProjectId(projectId: string): void {
  if (!projectId.trim()) {
    throw new FirestoreConfigError('Firebase project ID is not set (NUXT_FIREBASE_PROJECT_ID).')
  }
}

/** The Admin app for `projectId`, initialised once (Auth, and Firestore when not federated). */
function adminApp(projectId: string): App {
  requireProjectId(projectId)

  const existing = getApps().find(app => app.name === APP_NAME)
  if (existing && existing.options.projectId !== projectId) {
    throw new FirestoreConfigError(
      `Firestore was already initialised for project "${existing.options.projectId}", not "${projectId}".`
    )
  }

  return existing ?? initializeApp({ projectId }, APP_NAME)
}

/** Firestore for `projectId`, created once: federated when `federation` is set, else through the Admin app. */
export function getFirestoreFor(projectId: string, federation?: FederationConfig): Firestore {
  if (!federation) return getFirestore(adminApp(projectId))
  requireProjectId(projectId)
  if (federated && federated.projectId !== projectId) {
    throw new FirestoreConfigError(`Firestore was already initialised for project "${federated.projectId}", not "${projectId}".`)
  }
  federated ??= {
    projectId,
    db: new CloudFirestore({
      projectId,
      authClient: new IdentityPoolClient(federationClientOptions(federation, vercelOidcToken))
    })
  }
  return federated.db
}

/** Firebase Auth (Admin) for `projectId`: verifies sign-in tokens issued for that project. */
export function getAuthFor(projectId: string): Auth {
  return getAuth(adminApp(projectId))
}

/** Firestore for the project in the private runtime config. Server routes call this. */
export function getDb(): Firestore {
  const { projectId, federation } = useRuntimeConfig().firebase
  return getFirestoreFor(projectId, activeFederation(federation, process.env, once))
}

/** Auth for the project in the private runtime config. The API sign-in check calls this. */
export function getAdminAuth(): Auth {
  return getAuthFor(useRuntimeConfig().firebase.projectId)
}

/** Tears down the Admin app; for tests only. */
export async function resetFirestoreForTests(): Promise<void> {
  await federated?.db.terminate()
  federated = undefined
  await Promise.all(getApps().filter(app => app.name === APP_NAME).map(app => deleteApp(app)))
}
