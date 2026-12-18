import { Firestore as CloudFirestore } from '@google-cloud/firestore'
import { Storage, type Bucket } from '@google-cloud/storage'
import { IdentityPoolClient } from 'google-auth-library'
import { deleteApp, getApps, initializeApp, type App } from 'firebase-admin/app'
import { getAuth, type Auth } from 'firebase-admin/auth'
import { getFirestore, type Firestore } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'
import { FirestoreConfigError } from '../config-error'
import { activeFederation, federationClientOptions, type FederationConfig } from './federation'
import { federatedAdminCredential } from './federated-admin-credential'
import { vercelOidcToken } from './vercel-oidc'

export { FirestoreConfigError }

// Server-only Firestore access (ADR 0004). The browser never reaches Firestore:
// the rules deny all client access and only these server routes use the Admin SDK.
//
// Credentials (ADR 0006): on Vercel, Workload Identity Federation. Vercel's short-lived OIDC
// token is exchanged for access as a service account; no key exists (the organisation forbids
// them). Firestore uses @google-cloud/firestore (the library the Admin SDK wraps, same types)
// with the federated client; the Admin app adapts that client for Auth's revocation lookup.
// Without federation settings the Admin SDK uses Application Default Credentials locally.
// Emulators need no credentials. Token signature verification uses public certificates; checking
// revocation and disabled status calls Firebase Auth and therefore needs the app credential.

const APP_NAME = 'orcaflex'

let federated: { projectId: string, config: FederationConfig, client: IdentityPoolClient, db?: CloudFirestore, storage?: Storage } | undefined
let warnedAboutFederation = false
let adminAppUsesFederation = false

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

/** The shared WIF client backs both Firebase Admin Auth and the custom Firestore client. */
function federatedClient(projectId: string, federation: FederationConfig): IdentityPoolClient {
  requireProjectId(projectId)
  if (federated && federated.projectId !== projectId) {
    throw new FirestoreConfigError(`Firestore was already initialised for project "${federated.projectId}", not "${projectId}".`)
  }
  if (federated && JSON.stringify(federated.config) !== JSON.stringify(federation)) {
    throw new FirestoreConfigError('Workload Identity Federation was already initialised with different settings.')
  }
  const state = federated ??= {
    projectId,
    config: federation,
    client: new IdentityPoolClient(federationClientOptions(federation, vercelOidcToken))
  }
  return state.client
}

/** The Admin app for `projectId`, initialised once with ADC or the configured WIF credential. */
function adminApp(projectId: string, federation?: FederationConfig): App {
  requireProjectId(projectId)

  const existing = getApps().find(app => app.name === APP_NAME)
  if (existing && existing.options.projectId !== projectId) {
    throw new FirestoreConfigError(
      `Firestore was already initialised for project "${existing.options.projectId}", not "${projectId}".`
    )
  }
  if (existing && adminAppUsesFederation !== Boolean(federation)) {
    throw new FirestoreConfigError('Firebase Admin was already initialised with different credentials.')
  }

  if (existing) return existing
  const app = initializeApp({
    projectId,
    ...(federation ? { credential: federatedAdminCredential(federatedClient(projectId, federation)) } : {})
  }, APP_NAME)
  adminAppUsesFederation = Boolean(federation)
  return app
}

/** Firestore for `projectId`, created once: federated when `federation` is set, else through the Admin app. */
export function getFirestoreFor(projectId: string, federation?: FederationConfig): Firestore {
  if (!federation) return getFirestore(adminApp(projectId))
  const client = federatedClient(projectId, federation)
  adminApp(projectId, federation)
  const state = federated
  if (!state) throw new FirestoreConfigError('Workload Identity Federation client was not initialised.')
  state.db ??= new CloudFirestore({ projectId, authClient: client })
  return state.db
}

/** Firebase Auth (Admin) for `projectId`: verifies sign-in tokens issued for that project. */
export function getAuthFor(projectId: string, federation?: FederationConfig): Auth {
  return getAuth(adminApp(projectId, federation))
}

/**
 * The Cloud Storage bucket for store files (step 10: logos), with the same credentials as
 * Firestore. Only called when a bucket name is configured.
 */
export function getBucketFor(projectId: string, bucketName: string, federation?: FederationConfig): Bucket {
  if (!federation) return getStorage(adminApp(projectId)).bucket(bucketName)
  const client = federatedClient(projectId, federation)
  const state = federated
  if (!state) throw new FirestoreConfigError('Workload Identity Federation client was not initialised.')
  state.storage ??= new Storage({ projectId, authClient: client })
  return state.storage.bucket(bucketName)
}

/** The store files bucket from the runtime config, or null until `NUXT_FIREBASE_STORAGE_BUCKET` is set. */
export function getStoreFilesBucket(): Bucket | null {
  const { projectId, federation, storageBucket } = useRuntimeConfig().firebase
  if (!storageBucket?.trim()) return null
  return getBucketFor(projectId, storageBucket.trim(), activeFederation(federation, process.env, once))
}

/** Firestore for the project in the private runtime config. Server routes call this. */
export function getDb(): Firestore {
  const { projectId, federation } = useRuntimeConfig().firebase
  return getFirestoreFor(projectId, activeFederation(federation, process.env, once))
}

/** Auth for the project in the private runtime config. The API sign-in check calls this. */
export function getAdminAuth(): Auth {
  const { projectId, federation } = useRuntimeConfig().firebase
  return getAuthFor(projectId, activeFederation(federation, process.env, once))
}

/** Tears down the Admin app; for tests only. */
export async function resetFirestoreForTests(): Promise<void> {
  await federated?.db?.terminate()
  federated = undefined
  await Promise.all(getApps().filter(app => app.name === APP_NAME).map(app => deleteApp(app)))
  adminAppUsesFederation = false
}
