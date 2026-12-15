import { expect, type Page } from '@playwright/test'

/** Where the signed-in browser state is kept between global setup and the tests (git-ignored). */
export const AUTH_STATE = 'playwright/.auth/user.json'

/** Fictitious person used by every test. */
export const TEST_USER = { name: 'Pessoa Teste', email: 'pessoa.teste@example.com' }

/**
 * Signs in from the login page through the Auth emulator's Google popup (the emulator stands in for
 * Google: no real account is used). Creates the account the first time, then picks it.
 */
export async function signInWithEmulatorGoogle(page: Page): Promise<void> {
  const popupOpened = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  const popup = await popupOpened
  await popup.waitForLoadState()
  const existing = popup.getByText(TEST_USER.email)
  if (await existing.count()) {
    await existing.first().click()
    return
  }
  await popup.locator('#add-account-button button').click()
  await popup.locator('#email-input').fill(TEST_USER.email)
  await popup.locator('#display-name-input').fill(TEST_USER.name)
  await popup.getByRole('button', { name: 'Sign in with Google.com' }).click()
  await expect.poll(() => popup.isClosed()).toBe(true)
}
