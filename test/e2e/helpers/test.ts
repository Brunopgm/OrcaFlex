import { test as base } from '@playwright/test'
import { sampleCatalog } from '../../support/sample-catalog'

export { expect } from '@playwright/test'

export const LAYOUT_CATALOG_VALUE = JSON.stringify({ version: 1, data: sampleCatalog() })

/**
 * Every page of a test starts with the catalog of the approved layout already saved (the app
 * itself starts empty). Only written while the key is missing, so a reload keeps what the test
 * changed, and a test's own init scripts (registered later) can still replace it.
 * `test.use({ layoutCatalog: false })` starts from a truly empty browser.
 */
export const test = base.extend<{ layoutCatalog: boolean }>({
  layoutCatalog: [true, { option: true }],
  context: async ({ context, layoutCatalog }, use) => {
    if (layoutCatalog) {
      await context.addInitScript((value) => {
        if (localStorage.getItem('orcaflex.catalog') === null) localStorage.setItem('orcaflex.catalog', value)
      }, LAYOUT_CATALOG_VALUE)
    }
    await use(context)
  }
})
