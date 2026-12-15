import type { IdentityPoolClientOptions } from 'google-auth-library'
import { FirestoreConfigError } from '../config-error'

/**
 * Workload Identity Federation settings (ADR 0006): which Google Cloud pool and provider trust
 * Vercel's OIDC tokens, and which service account the server then acts as. None of them is a
 * secret. All empty: not federated (emulators, or a local key file through
 * GOOGLE_APPLICATION_CREDENTIALS).
 */
export interface FederationConfig {
  projectNumber: string
  poolId: string
  providerId: string
  serviceAccount: string
}

const VARIABLES: Record<keyof FederationConfig, string> = {
  projectNumber: 'NUXT_FIREBASE_FEDERATION_PROJECT_NUMBER',
  poolId: 'NUXT_FIREBASE_FEDERATION_POOL_ID',
  providerId: 'NUXT_FIREBASE_FEDERATION_PROVIDER_ID',
  serviceAccount: 'NUXT_FIREBASE_FEDERATION_SERVICE_ACCOUNT'
}

const FORMATS: Record<keyof FederationConfig, RegExp> = {
  projectNumber: /^\d{6,20}$/,
  poolId: /^[a-z0-9-]{4,32}$/,
  providerId: /^[a-z0-9-]{4,32}$/,
  serviceAccount: /^[a-z][a-z0-9-]{4,28}[a-z0-9]@[a-z0-9-]+\.iam\.gserviceaccount\.com$/
}

const KEYS = Object.keys(VARIABLES) as (keyof FederationConfig)[]

/** Nuxt turns numeric environment variables into numbers (the project number is all digits). */
function text(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

export function parseFederation(raw: Partial<Record<keyof FederationConfig, unknown>> | undefined): FederationConfig | undefined {
  const values = Object.fromEntries(KEYS.map(key => [key, text(raw?.[key])])) as unknown as FederationConfig
  const missing = KEYS.filter(key => !values[key])
  if (missing.length === KEYS.length) return undefined
  if (missing.length) {
    throw new FirestoreConfigError(`Workload Identity Federation is partly configured; set ${missing.map(key => VARIABLES[key]).join(', ')}.`)
  }
  const invalid = KEYS.filter(key => !FORMATS[key].test(values[key]))
  if (invalid.length) {
    throw new FirestoreConfigError(`Invalid ${invalid.map(key => VARIABLES[key]).join(', ')}.`)
  }
  return values
}

/**
 * The federation settings to use here: only on Vercel (VERCEL=1), the one place that sends the
 * OIDC token. Elsewhere any setting is ignored, unchecked, with a warning, and Application Default
 * Credentials apply (emulators, or `gcloud auth application-default login` with your own account).
 */
export function activeFederation(
  raw: Partial<Record<keyof FederationConfig, unknown>> | undefined,
  env: Record<string, string | undefined> = process.env,
  warn: (message: string) => void = message => console.warn(message)
): FederationConfig | undefined {
  if (env.VERCEL === '1') return parseFederation(raw)
  if (!KEYS.some(key => text(raw?.[key]))) return undefined
  warn('[firestore] NUXT_FIREBASE_FEDERATION_* work only on Vercel; using Application Default Credentials here (firebase/README.md).')
  return undefined
}

type Supplier = () => Promise<string>

/** Options for google-auth-library's IdentityPoolClient: Vercel token → Google STS → service account. */
export function federationClientOptions(config: FederationConfig, subjectToken: Supplier): IdentityPoolClientOptions & { subject_token_supplier: { getSubjectToken: Supplier } } {
  const { projectNumber, poolId, providerId, serviceAccount } = config
  return {
    type: 'external_account',
    audience: `//iam.googleapis.com/projects/${projectNumber}/locations/global/workloadIdentityPools/${poolId}/providers/${providerId}`,
    subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
    token_url: 'https://sts.googleapis.com/v1/token',
    service_account_impersonation_url: `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${serviceAccount}:generateAccessToken`,
    subject_token_supplier: { getSubjectToken: subjectToken }
  }
}
