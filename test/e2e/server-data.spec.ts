import { expect, test } from './helpers/test'
import type { Page } from '@playwright/test'

// The catalog comes from the server (Firestore emulator). Failures keep what is on screen and
// what was typed; other people's changes show up when the user comes back to the tab.

/** What a tab does when the user comes back to it: reload the saved lists from the server. */
async function comeBackTo(page: Page) {
  await page.bringToFront()
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
}

async function fillNewItem(page: Page) {
  await page.getByRole('button', { name: 'Novo item' }).click()
  const dialog = page.getByRole('dialog', { name: 'Novo item' })
  await dialog.getByLabel('Nome do item').fill('Vidro fumê')
  await dialog.getByLabel('Por metro quadrado').check()
  await dialog.getByLabel('Valor').fill('200')
  return dialog
}

test('a failed load says so, keeps the screen and recovers on retry', async ({ page }) => {
  await page.route('**/api/catalog', route => route.abort('internetdisconnected'))
  await page.goto('/cadastros')
  const banner = page.getByRole('alert').filter({ hasText: 'Não foi possível carregar o catálogo.' })
  await expect(banner).toContainText('Sem conexão com o servidor')
  await expect(page.getByRole('tab', { name: 'Itens (0)' })).toBeVisible()

  await page.unroute('**/api/catalog')
  await banner.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(banner).toBeHidden()
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
})

test('a server error while loading says so, not "check the connection"', async ({ page }) => {
  await page.route('**/api/catalog', route => route.fulfill({ status: 500, json: { reason: 'notConfigured' } }))
  await page.goto('/cadastros')
  const banner = page.getByRole('alert').filter({ hasText: 'Não foi possível carregar o catálogo.' })
  await expect(banner).toContainText('O servidor encontrou um erro')
  await expect(banner).not.toContainText('conexão')
})

test('an expired sign-in while loading says so, not "check the connection"', async ({ page }) => {
  await page.route('**/api/catalog', route => route.fulfill({ status: 401, json: { reason: 'unauthenticated' } }))
  await page.goto('/cadastros')
  const banner = page.getByRole('alert').filter({ hasText: 'Não foi possível carregar o catálogo.' })
  await expect(banner).toContainText('Sua sessão expirou')
  await expect(banner).not.toContainText('Verifique a conexão')
})

test('a failed save shows an error and keeps what was typed', async ({ page }) => {
  await page.goto('/cadastros')
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
  await page.route('**/api/catalog/items', route => route.fulfill({ status: 500, json: { reason: 'saveFailed' } }))

  const dialog = await fillNewItem(page)
  await dialog.getByRole('button', { name: 'Salvar item' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Não foi possível salvar: sem conexão ou erro no servidor')
  await expect(dialog.getByLabel('Nome do item')).toHaveValue('Vidro fumê')

  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
})

test('an expired sign-in keeps what was typed and asks to sign in again', async ({ page }) => {
  await page.goto('/cadastros')
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
  await page.route('**/api/catalog/items', route => route.fulfill({ status: 401, json: { reason: 'unauthenticated' } }))

  const dialog = await fillNewItem(page)
  await dialog.getByRole('button', { name: 'Salvar item' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Sua sessão expirou')
  await expect(dialog.getByLabel('Nome do item')).toHaveValue('Vidro fumê')
})

test('another tab: lists refresh on return, open dialogs are kept and stale saves are refused', async ({ context }) => {
  const first = await context.newPage()
  const second = await context.newPage()
  await first.goto('/cadastros')
  await second.goto('/cadastros')
  await expect(second.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()

  // The second tab starts editing Puxador before the first tab changes it.
  await second.getByRole('button', { name: 'Editar Puxador' }).click()
  const staleDialog = second.getByRole('dialog', { name: 'Editar item' })
  await staleDialog.getByLabel('Valor').fill('25,00')

  await first.getByRole('button', { name: 'Editar Puxador' }).click()
  const firstDialog = first.getByRole('dialog', { name: 'Editar item' })
  await firstDialog.getByLabel('Valor').fill('20,00')
  await firstDialog.getByRole('button', { name: 'Salvar item' }).click()
  await expect(firstDialog).toBeHidden()

  // Coming back refreshes the list behind the open dialog (hidden from the accessibility tree
  // while the dialog is open, hence the CSS locator); the dialog keeps what was typed.
  await comeBackTo(second)
  await expect(second.locator('tbody tr', { hasText: 'Puxador' })).toContainText('R$ 20,00 / un')
  await expect(staleDialog.getByLabel('Valor')).toHaveValue('25,00')

  await staleDialog.getByRole('button', { name: 'Salvar item' }).click()
  await expect(staleDialog.getByRole('alert')).toContainText('Este item foi alterado por outra pessoa ou em outra aba.')
  await staleDialog.getByRole('button', { name: 'Cancelar' }).click()

  await first.bringToFront()
  await first.getByRole('button', { name: 'Novo item' }).click()
  const newDialog = first.getByRole('dialog', { name: 'Novo item' })
  await newDialog.getByLabel('Nome do item').fill('Borracha de vedação')
  await newDialog.getByLabel('Por unidade').check()
  await newDialog.getByLabel('Valor').fill('5')
  await newDialog.getByRole('button', { name: 'Salvar item' }).click()
  await expect(first.getByRole('tab', { name: 'Itens (10)' })).toBeVisible()
  await comeBackTo(second)
  await expect(second.getByRole('tab', { name: 'Itens (10)' })).toBeVisible()
})

test('a new browser sees the catalog saved in another one', async ({ page, browser }) => {
  await page.goto('/cadastros')
  const dialog = await fillNewItem(page)
  await dialog.getByRole('button', { name: 'Salvar item' }).click()
  await expect(page.getByRole('tab', { name: 'Itens (10)' })).toBeVisible()

  const other = await browser.newContext({ storageState: await page.context().storageState({ indexedDB: true }), baseURL: test.info().project.use.baseURL })
  const otherPage = await other.newPage()
  await otherPage.goto('/cadastros')
  await expect(otherPage.getByRole('tab', { name: 'Itens (10)' })).toBeVisible()
  await expect(otherPage.getByRole('row').filter({ hasText: 'Vidro fumê' })).toBeVisible()
  await other.close()
})

test('the phase-1 catalog and quotes left in the browser are removed', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      for (const key of ['orcaflex.catalog', 'orcaflex.catalog.backup', 'orcaflex.quotes', 'orcaflex.quotes.backup']) localStorage.setItem(key, '{}')
      sessionStorage.setItem('seeded', '1')
    }
  })
  await page.goto('/cadastros')
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
  const left = await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('orcaflex.') && key !== 'orcaflex.draft'))
  expect(left).toEqual([])
})
