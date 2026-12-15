import { expect, test } from './helpers/test'
import { signInWithEmulatorGoogle, TEST_USER } from './helpers/auth'
import type { Page } from '@playwright/test'

// Google sign-in through the Auth emulator (no real Google account). Fictitious user only.

/** Below 768 px the navigation lives in the ☰ menu. */
async function openNavigation(page: Page) {
  if ((page.viewportSize()?.width ?? 0) < 768) await page.getByRole('button', { name: 'Abrir menu' }).click()
}

test.describe('signed out', () => {
  test.use({ signedIn: false })

  test('any page leads to the login page, and sign-in returns to it', async ({ page }) => {
    await page.goto('/cadastros')
    await expect(page).toHaveURL(/\/login\?redirect=(%2F|\/)cadastros$/)
    await expect(page).toHaveTitle('Entrar · OrcaFlex')
    await expect(page.getByRole('heading', { name: 'Entrar no OrcaFlex' })).toBeVisible()

    await signInWithEmulatorGoogle(page)
    await expect(page).toHaveURL(/\/cadastros$/)
    await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
  })

  test('the return path never leaves the app', async ({ page }) => {
    await page.goto('/login?redirect=//evil.example.com/x')
    await signInWithEmulatorGoogle(page)
    await expect(page).toHaveURL(/\/orcamentos$/)
  })

  test('the API answers nothing without a sign-in', async ({ page }) => {
    await page.goto('/login')
    for (const path of ['/api/catalog', '/api/quotes']) {
      const reply = await page.evaluate(async url => {
        const response = await fetch(url)
        return { status: response.status, body: await response.json() }
      }, path)
      expect(reply).toEqual({ status: 401, body: { reason: 'unauthenticated' } })
    }
  })

  test('the login page fits every screen', async ({ page }) => {
    await page.goto('/login')
    await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible()
    const overflows = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(overflows).toBe(false)
  })
})

test('a signed-in person skips the login page', async ({ page }) => {
  await page.goto('/login?redirect=/cadastros')
  await expect(page).toHaveURL(/\/cadastros$/)
})

test('"Sair" erases the quote being built and its backup, and returns to the login page', async ({ page }) => {
  await page.goto('/orcamentos')
  // A backup of an earlier unreadable draft (fictitious customer) must go too.
  await page.evaluate(() => localStorage.setItem('orcaflex.draft.backup', '{"customer":{"name":"Joana Lima"}}'))
  await page.getByLabel('Nome', { exact: true }).fill('Maria Souza')
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('orcaflex.draft') ?? 'null')?.data.customer.name)).toBe('Maria Souza')

  await openNavigation(page)
  await page.getByRole('button', { name: 'Sair' }).last().click()
  await expect(page).toHaveURL(/\/login$/)
  expect(await page.evaluate(() => [localStorage.getItem('orcaflex.draft.backup'), JSON.parse(localStorage.getItem('orcaflex.draft') ?? 'null')?.data.customer.name ?? ''])).toEqual([null, ''])

  await page.goto('/orcamentos')
  await expect(page).toHaveURL(/\/login\?redirect=/)

  // Signing in again starts from an empty simulation.
  await signInWithEmulatorGoogle(page)
  await expect(page).toHaveURL(/\/orcamentos$/)
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('')
  await openNavigation(page)
  await expect(page.getByRole('navigation', { name: 'Navegação principal' }).last()).toContainText(TEST_USER.email)
})
