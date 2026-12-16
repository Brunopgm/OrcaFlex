import { expect, type Page } from '@playwright/test'

/** A fictitious Google account of the Auth emulator. */
export interface TestPerson {
  name: string
  email: string
}

/** Store admin of the test store; every test runs as them unless it says otherwise. */
export const TEST_USER: TestPerson = { name: 'Pessoa Teste', email: 'pessoa.teste@example.com' }

/**
 * The people the tests sign in as (ADR 0007). The platform admin's email matches
 * NUXT_PLATFORM_ADMIN_EMAIL in playwright.config.ts; the test fixture (helpers/test.ts) makes
 * `storeAdmin` and `employee` members of the test store; `outsider` has no store.
 */
export const PEOPLE = {
  storeAdmin: TEST_USER,
  employee: { name: 'Funcionária Teste', email: 'funcionaria.teste@example.com' },
  platformAdmin: { name: 'Plataforma Teste', email: 'plataforma.teste@example.com' },
  outsider: { name: 'Visitante Teste', email: 'visitante.teste@example.com' }
} as const satisfies Record<string, TestPerson>

export type Person = keyof typeof PEOPLE

/** Where each person's signed-in browser state is kept between global setup and the tests (git-ignored). */
export function authState(person: Person): string {
  return `playwright/.auth/${person}.json`
}

/** The store admin's state (kept for older specs). */
export const AUTH_STATE = authState('storeAdmin')

/**
 * Signs in from the login page through the Auth emulator's Google popup (the emulator stands in for
 * Google: no real account is used). Creates the account the first time, then picks it.
 */
export async function signInWithEmulatorGoogle(page: Page, person: TestPerson = TEST_USER): Promise<void> {
  const popupOpened = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Entrar com Google' }).click()
  const popup = await popupOpened
  await popup.waitForLoadState()
  const existing = popup.getByText(person.email)
  if (await existing.count()) {
    await existing.first().click()
    return
  }
  await popup.locator('#add-account-button button').click()
  await popup.locator('#email-input').fill(person.email)
  await popup.locator('#display-name-input').fill(person.name)
  await popup.getByRole('button', { name: 'Sign in with Google.com' }).click()
  await expect.poll(() => popup.isClosed()).toBe(true)
}
