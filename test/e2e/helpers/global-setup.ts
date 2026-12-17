import { chromium, type FullConfig } from '@playwright/test'
import { authState, PEOPLE, signInWithEmulatorGoogle, type Person } from './auth'

/**
 * Signs each test person in once through the login page and the Auth emulator, and saves their
 * browser state (Firebase keeps the session in IndexedDB), so tests start signed in as any of them
 * (`test.use({ person })`). Where each one lands depends on the data each test seeds, so this only
 * waits to leave the login page.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]!.use.baseURL!
  const browser = await chromium.launch()
  for (const person of Object.keys(PEOPLE) as Person[]) {
    const context = await browser.newContext({ baseURL })
    const page = await context.newPage()
    await page.goto('/login')
    await signInWithEmulatorGoogle(page, PEOPLE[person])
    await page.waitForURL(url => url.pathname !== '/login')
    // Only the sign-in is kept: no draft or other app data.
    await page.evaluate(() => localStorage.clear())
    await context.storageState({ path: authState(person), indexedDB: true })
    await context.close()
  }
  await browser.close()
}
