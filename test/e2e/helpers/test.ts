import { test as base } from '@playwright/test'
import { sampleCatalog } from '../../support/sample-catalog'
import { AUTH_STATE, TEST_USER } from './auth'
import { resetFirestore, seedCatalog, seedStore, TEST_STORE } from './backend'

export { expect } from '@playwright/test'

/**
 * Every test starts signed in (global setup) as the admin of the test store, whose catalog is the
 * approved layout (the app itself starts empty), and a new browser context (empty draft).
 * `test.use({ layoutCatalog: false })` starts from an empty catalog; `test.use({ signedIn: false })`
 * from a signed-out browser. Tests share the emulators, so they run one at a time.
 */
export const test = base.extend<{ layoutCatalog: boolean, signedIn: boolean, backend: undefined }>({
  layoutCatalog: [true, { option: true }],
  signedIn: [true, { option: true }],
  storageState: async ({ signedIn }, use) => {
    await use(signedIn ? AUTH_STATE : { cookies: [], origins: [] })
  },
  backend: [async ({ layoutCatalog }, use) => {
    await resetFirestore()
    await seedStore(TEST_STORE, [{ email: TEST_USER.email, role: 'admin' }])
    if (layoutCatalog) await seedCatalog(sampleCatalog())
    await use(undefined)
  }, { auto: true }]
})
