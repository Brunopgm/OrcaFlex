import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, it } from 'vitest'
import { assertFails, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc } from 'firebase/firestore'

// Runs only inside `npm run test:emulator` (Firestore emulator, Java 21+).
// The browser must never read or write Firestore: every path is denied,
// with or without a signed-in user (docs/features/03-firestore.md).

const paths = ['items/x', 'models/x', 'quotes/x', 'counters/quotes', 'anything/else/deeper/doc']

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-orcaflex',
    firestore: { rules: readFileSync('firebase/firestore.rules', 'utf8') }
  })
})

afterAll(async () => {
  await env?.cleanup()
})

describe.each([
  ['unauthenticated client', () => env.unauthenticatedContext()],
  ['signed-in client', () => env.authenticatedContext('test-user')]
])('%s', (_label, context) => {
  it.each(paths)('cannot read %s', async (path) => {
    await assertFails(getDoc(doc(context().firestore(), path)))
  })

  it.each(paths)('cannot write %s', async (path) => {
    await assertFails(setDoc(doc(context().firestore(), path), { value: 1 }))
  })
})
