import { chromium, type FullConfig } from '@playwright/test'
import { AUTH_STATE, signInWithEmulatorGoogle } from './auth'

/**
 * Signs in once through the login page and the Auth emulator, and saves the browser state
 * (Firebase keeps the session in IndexedDB), so every test starts signed in. Tests that need a
 * signed-out browser use `test.use({ signedIn: false })`.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]!.use.baseURL!
  const browser = await chromium.launch()
  const context = await browser.newContext({ baseURL })
  const page = await context.newPage()
  await page.goto('/login')
  await signInWithEmulatorGoogle(page)
  await page.waitForURL(url => url.pathname === '/orcamentos')
  // Only the sign-in is kept: no draft or other app data.
  await page.evaluate(() => localStorage.clear())
  await context.storageState({ path: AUTH_STATE, indexedDB: true })
  await browser.close()
}
