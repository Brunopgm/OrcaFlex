import { FirestoreConfigError } from '../config-error'

/** The parts of a Google service-account key the Admin SDK needs (ADR 0006). */
export interface ServiceAccountKey {
  projectId: string
  clientEmail: string
  privateKey: string
}

const VARIABLE = 'NUXT_FIREBASE_SERVICE_ACCOUNT'

/**
 * Reads the service-account key from its environment variable: the JSON file as downloaded from
 * Google Cloud, or that JSON in base64. Empty means "no key" (Application Default Credentials:
 * the emulators locally). Errors never repeat any part of the value: it is a secret.
 */
export function parseServiceAccount(raw: string): ServiceAccountKey | undefined {
  const text = raw.trim()
  if (!text) return undefined

  const data = parseJson(text) ?? parseJson(Buffer.from(text, 'base64').toString('utf8'))
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new FirestoreConfigError(`${VARIABLE} is not a service-account JSON key (or that JSON in base64).`)
  }

  const { project_id: projectId, client_email: clientEmail, private_key: rawKey } = data as Record<string, unknown>
  if (!nonEmpty(projectId) || !nonEmpty(clientEmail) || !nonEmpty(rawKey)) {
    throw new FirestoreConfigError(`${VARIABLE} lacks project_id, client_email or private_key.`)
  }

  // Keys pasted into dashboards sometimes keep "\n" as two characters.
  const privateKey = rawKey.replace(/\\n/g, '\n')
  if (!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(privateKey)) {
    throw new FirestoreConfigError(`${VARIABLE} has a private_key that is not a PEM private key.`)
  }
  return { projectId, clientEmail, privateKey }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  }
  catch {
    return undefined
  }
}

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== ''
}
