import { generateKeyPairSync } from 'node:crypto'
import { afterEach, describe, expect, it } from 'vitest'
import { parseServiceAccount } from '../../../server/utils/service-account'
import { FirestoreConfigError, getFirestoreFor, resetFirestoreForTests } from '../../../server/utils/firestore'

// A throwaway key made for the test run; it belongs to no real account.
const privateKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey
  .export({ type: 'pkcs8', format: 'pem' }).toString()
const key = {
  type: 'service_account',
  project_id: 'demo-orcaflex',
  client_email: 'orcaflex-server@demo-orcaflex.iam.gserviceaccount.com',
  private_key: privateKey
}
const json = JSON.stringify(key)

describe('parseServiceAccount', () => {
  it('is absent when the variable is empty', () => {
    expect(parseServiceAccount('')).toBeUndefined()
    expect(parseServiceAccount('   ')).toBeUndefined()
  })

  it('reads the JSON key as downloaded, or base64-encoded', () => {
    const expected = { projectId: 'demo-orcaflex', clientEmail: key.client_email, privateKey }
    expect(parseServiceAccount(json)).toEqual(expected)
    expect(parseServiceAccount(Buffer.from(json).toString('base64'))).toEqual(expected)
  })

  it('accepts a private key whose line breaks were pasted as \\n', () => {
    const pasted = JSON.stringify({ ...key, private_key: privateKey.replace(/\n/g, '\\n') })
    expect(parseServiceAccount(pasted)?.privateKey).toBe(privateKey)
  })

  it.each([
    ['not JSON', 'not a key'],
    ['a JSON array', '[]'],
    ['no project', JSON.stringify({ ...key, project_id: '' })],
    ['no email', JSON.stringify({ ...key, client_email: undefined })],
    ['no private key', JSON.stringify({ ...key, private_key: 42 })],
    ['a private key that is not PEM', JSON.stringify({ ...key, private_key: 'secret-value' })]
  ])('refuses %s without repeating the value', (_label, raw) => {
    let error: unknown
    try {
      parseServiceAccount(raw)
    }
    catch (caught) {
      error = caught
    }
    expect(error).toBeInstanceOf(FirestoreConfigError)
    const message = (error as Error).message
    expect(message).toContain('NUXT_FIREBASE_SERVICE_ACCOUNT')
    for (const secret of ['secret-value', 'BEGIN PRIVATE KEY', 'not a key', key.client_email]) {
      expect(message).not.toContain(secret)
    }
  })
})

describe('getFirestoreFor with a service-account key', () => {
  afterEach(async () => {
    await resetFirestoreForTests()
  })

  it('initialises with the key for the configured project', () => {
    expect(getFirestoreFor('demo-orcaflex', json)).toBe(getFirestoreFor('demo-orcaflex', json))
  })

  it('refuses a key that belongs to another project', () => {
    expect(() => getFirestoreFor('orca-flex', json)).toThrow(FirestoreConfigError)
    expect(() => getFirestoreFor('orca-flex', json)).toThrow(/another project/)
  })
})
