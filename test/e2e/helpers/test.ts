import { test as base } from '@playwright/test'
import { sampleCatalog } from '../../support/sample-catalog'
import { AUTH_STATE } from './auth'
import { resetFirestore, seedCatalog } from './backend'

export { expect } from '@playwright/test'

/**
 * Every test starts signed in (global setup) with an empty Firestore holding the catalog of the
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
    if (layoutCatalog) await seedCatalog(sampleCatalog())
    await use(undefined)
  }, { auto: true }]
})
