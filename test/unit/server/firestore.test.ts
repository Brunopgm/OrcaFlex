import { afterEach, describe, expect, it } from 'vitest'
import { FirestoreConfigError, getFirestoreFor, resetFirestoreForTests } from '../../../server/utils/firestore'

// No emulator needed: the Admin SDK connects lazily, on the first read or write.
describe('getFirestoreFor', () => {
  afterEach(async () => {
    await resetFirestoreForTests()
  })

  it('refuses an empty project ID', () => {
    expect(() => getFirestoreFor('')).toThrow(FirestoreConfigError)
    expect(() => getFirestoreFor('   ')).toThrow(FirestoreConfigError)
  })

  it('initialises the app once and returns the same instance', () => {
    const first = getFirestoreFor('demo-orcaflex')
    expect(getFirestoreFor('demo-orcaflex')).toBe(first)
  })

  it('refuses to switch to another project once initialised', () => {
    getFirestoreFor('demo-orcaflex')
    expect(() => getFirestoreFor('orca-flex')).toThrow(/already initialised/)
  })
})
