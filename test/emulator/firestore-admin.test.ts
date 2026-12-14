import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getFirestoreFor, resetFirestoreForTests } from '../../server/utils/firestore'

// Runs only inside `npm run test:emulator`, which sets FIRESTORE_EMULATOR_HOST.
// The Admin SDK bypasses the deny-all rules, which is how the server routes work.

describe('Admin SDK against the emulator', () => {
  beforeAll(() => {
    if (!process.env.FIRESTORE_EMULATOR_HOST) {
      throw new Error('FIRESTORE_EMULATOR_HOST is not set: run these tests with `npm run test:emulator`.')
    }
  })

  afterAll(async () => {
    await resetFirestoreForTests()
  })

  it('writes and reads a document', async () => {
    const db = getFirestoreFor('demo-orcaflex')
    const ref = db.collection('emulatorCheck').doc()

    await ref.set({ label: 'fictitious', count: 1 })
    const snapshot = await ref.get()

    expect(snapshot.data()).toEqual({ label: 'fictitious', count: 1 })
    await ref.delete()
  })
})
