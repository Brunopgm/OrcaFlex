import { expect, test } from '@playwright/test'

const CATALOG_KEY = 'orcaflex.catalog'
const BACKUP_KEY = 'orcaflex.catalog.backup'

test('unreadable catalog: keeps a backup, restores the sample and warns', async ({ page }) => {
  await page.addInitScript(([key]) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(key!, '{broken')
      sessionStorage.setItem('seeded', '1')
    }
  }, [CATALOG_KEY])
  await page.goto('/cadastros')

  await expect(page.getByRole('alert').filter({ hasText: 'não puderam ser lidos' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
  expect(await page.evaluate(key => localStorage.getItem(key), BACKUP_KEY)).toBe('{broken')
})

test('backup cannot be written: banner, saving off, original untouched', async ({ page }) => {
  await page.addInitScript(([key, backupKey]) => {
    localStorage.setItem(key!, '{broken')
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name: string, value: string) {
      if (name === backupKey) throw new DOMException('full', 'QuotaExceededError')
      return setItem.call(this, name, value)
    }
  }, [CATALOG_KEY, BACKUP_KEY])
  await page.goto('/cadastros')

  await expect(page.getByRole('alert').filter({ hasText: 'Não é possível salvar o catálogo neste navegador no momento' })).toBeVisible()
  await page.getByRole('button', { name: 'Novo item' }).click()
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Salvar item' })).toBeDisabled()
  expect(await page.evaluate(key => localStorage.getItem(key), CATALOG_KEY)).toBe('{broken')
})

test('a failed save shows an error and keeps what was typed', async ({ page }) => {
  await page.goto('/cadastros')
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
  await page.evaluate((key) => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name: string, value: string) {
      if (name === key) throw new DOMException('full', 'QuotaExceededError')
      return setItem.call(this, name, value)
    }
  }, CATALOG_KEY)

  await page.getByRole('button', { name: 'Novo item' }).click()
  const dialog = page.getByRole('dialog', { name: 'Novo item' })
  await dialog.getByLabel('Nome do item').fill('Vidro fumê')
  await dialog.getByLabel('Por metro quadrado').check()
  await dialog.getByLabel('Valor').fill('200')
  await dialog.getByRole('button', { name: 'Salvar item' }).click()

  await expect(dialog.getByRole('alert')).toContainText('Não foi possível salvar neste navegador')
  await expect(dialog.getByLabel('Nome do item')).toHaveValue('Vidro fumê')

  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
})

test('another tab: lists refresh, open dialogs are kept and stale saves are refused', async ({ context }) => {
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

  // The list behind the open dialog refreshed (it is hidden from the accessibility tree while
  // the dialog is open, hence the CSS locator); the dialog kept what was typed.
  await expect(second.locator('tbody tr', { hasText: 'Puxador' })).toContainText('R$ 20,00 / un')
  await expect(staleDialog.getByLabel('Valor')).toHaveValue('25,00')

  await staleDialog.getByRole('button', { name: 'Salvar item' }).click()
  await expect(staleDialog.getByRole('alert')).toContainText('Este item foi alterado em outra aba.')
  await staleDialog.getByRole('button', { name: 'Cancelar' }).click()

  await first.getByRole('button', { name: 'Novo item' }).click()
  const newDialog = first.getByRole('dialog', { name: 'Novo item' })
  await newDialog.getByLabel('Nome do item').fill('Borracha de vedação')
  await newDialog.getByLabel('Por unidade').check()
  await newDialog.getByLabel('Valor').fill('5')
  await newDialog.getByRole('button', { name: 'Salvar item' }).click()
  await expect(second.getByRole('tab', { name: 'Itens (10)' })).toBeVisible()
})

test('data that breaks while the page is open: the save is refused and the warning shown', async ({ page }) => {
  await page.goto('/cadastros')
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
  await page.getByRole('button', { name: 'Editar Puxador' }).click()
  const dialog = page.getByRole('dialog', { name: 'Editar item' })
  await dialog.getByLabel('Valor').fill('25,00')

  // Same tab, so no storage event: only the save itself can notice.
  await page.evaluate(key => localStorage.setItem(key, '{broken'), CATALOG_KEY)
  await dialog.getByRole('button', { name: 'Salvar item' }).click()

  await expect(dialog.getByRole('alert')).toContainText('o catálogo de exemplo foi restaurado. Nada foi salvo')
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'não puderam ser lidos' })).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: 'Puxador' })).toContainText('R$ 18,00 / un')
  expect(await page.evaluate(key => localStorage.getItem(key), BACKUP_KEY)).toBe('{broken')
})

test('saving comes back when another tab makes the data readable again', async ({ context }) => {
  const blocked = await context.newPage()
  await blocked.addInitScript(([key, backupKey]) => {
    localStorage.setItem(key!, '{broken')
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name: string, value: string) {
      if (name === backupKey) throw new DOMException('full', 'QuotaExceededError')
      return setItem.call(this, name, value)
    }
  }, [CATALOG_KEY, BACKUP_KEY])
  await blocked.goto('/cadastros')
  const banner = blocked.getByRole('alert').filter({ hasText: 'Não é possível salvar o catálogo neste navegador no momento' })
  await expect(banner).toBeVisible()

  // A tab where the backup works backs up the broken data and restores the sample.
  const healthy = await context.newPage()
  await healthy.goto('/cadastros')
  await expect(healthy.getByRole('alert').filter({ hasText: 'não puderam ser lidos' })).toBeVisible()

  await expect(banner).toBeHidden()
  await blocked.getByRole('button', { name: 'Novo item' }).click()
  await expect(blocked.getByRole('dialog').getByRole('button', { name: 'Salvar item' })).toBeEnabled()
})
