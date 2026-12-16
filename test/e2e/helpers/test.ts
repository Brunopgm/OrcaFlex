import { test as base } from '@playwright/test'
import { sampleCatalog } from '../../support/sample-catalog'
import { authState, PEOPLE, type Person } from './auth'
import { resetFirestore, seedCatalog, seedStore, TEST_STORE } from './backend'

export { expect } from '@playwright/test'

/**
 * Every test starts with an empty Firestore holding the test store (ADR 0007), whose admin is
 * `PEOPLE.storeAdmin` and employee `PEOPLE.employee`, with the catalog of the approved layout (the
 * app itself starts empty), and a new browser context (empty draft), signed in as the store admin.
 * `test.use({ person: 'employee' | 'platformAdmin' | 'outsider' })` signs in as someone else;
 * `test.use({ signedIn: false })` starts signed out; `test.use({ layoutCatalog: false })` from an
 * empty catalog. Tests share the emulators, so they run one at a time.
 */
export const test = base.extend<{ layoutCatalog: boolean, signedIn: boolean, person: Person, backend: undefined }>({
  layoutCatalog: [true, { option: true }],
  signedIn: [true, { option: true }],
  person: ['storeAdmin', { option: true }],
  storageState: async ({ signedIn, person }, use) => {
    await use(signedIn ? authState(person) : { cookies: [], origins: [] })
  },
  backend: [async ({ layoutCatalog }, use) => {
    await resetFirestore()
    await seedStore(TEST_STORE, [
      { email: PEOPLE.storeAdmin.email, role: 'admin' },
      { email: PEOPLE.employee.email, role: 'employee' }
    ])
    if (layoutCatalog) await seedCatalog(sampleCatalog())
    await use(undefined)
  }, { auto: true }]
})
