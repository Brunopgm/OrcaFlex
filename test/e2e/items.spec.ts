import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/cadastros')
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
})

test('creates an item that survives a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Novo item' }).click()
  const dialog = page.getByRole('dialog', { name: 'Novo item' })
  await dialog.getByLabel('Nome do item').fill('Vidro temperado')
  await dialog.getByLabel('Por metro quadrado').check()
  await dialog.getByLabel('Valor').fill('320,50')
  await dialog.getByRole('button', { name: 'Salvar item' }).click()

  await expect(dialog).toBeHidden()
  await expect(page.getByRole('tab', { name: 'Itens (10)' })).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: 'Vidro temperado' })).toContainText('R$ 320,50 / m²')

  await page.reload()
  await expect(page.getByRole('row').filter({ hasText: 'Vidro temperado' })).toContainText('R$ 320,50 / m²')
})

test('edits an item price', async ({ page }) => {
  await page.getByRole('button', { name: 'Editar Puxador' }).click()
  const dialog = page.getByRole('dialog', { name: 'Editar item' })
  await expect(dialog.getByLabel('Valor')).toHaveValue('18,00')
  await dialog.getByLabel('Valor').fill('19,90')
  await dialog.getByRole('button', { name: 'Salvar item' }).click()

  await expect(dialog).toBeHidden()
  await expect(page.getByRole('row').filter({ hasText: 'Puxador' })).toContainText('R$ 19,90 / un')
})

test('refuses a duplicate name ignoring case and accents', async ({ page }) => {
  await page.getByRole('button', { name: 'Novo item' }).click()
  const dialog = page.getByRole('dialog', { name: 'Novo item' })
  await dialog.getByLabel('Nome do item').fill('  roldanás ')
  await dialog.getByLabel('Por unidade').check()
  await dialog.getByLabel('Valor').fill('10')
  await dialog.getByRole('button', { name: 'Salvar item' }).click()

  await expect(dialog.getByText('Já existe um item com esse nome')).toBeVisible()
  await expect(dialog.getByLabel('Nome do item')).toHaveValue('  roldanás ')
})

test('does not let a used item change its pricing unit', async ({ page }) => {
  await page.getByRole('button', { name: 'Editar Vidro A' }).click()
  const dialog = page.getByRole('dialog', { name: 'Editar item' })
  await expect(dialog.getByLabel('Por unidade')).toBeDisabled()
  await expect(dialog.getByText('A cobrança não pode mudar enquanto o item for usado nos modelos')).toBeVisible()
})
