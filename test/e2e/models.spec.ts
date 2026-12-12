import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/cadastros')
  await page.getByRole('tab', { name: 'Modelos (4)' }).click()
})

async function pickItem(page: Page, dialog: Locator, search: string, option: string) {
  await dialog.getByRole('button', { name: 'Adicionar item' }).click()
  await page.getByPlaceholder('Buscar item').fill(search)
  await page.getByRole('option', { name: option, exact: true }).click()
}

const card = (page: Page, name: string) =>
  page.getByRole('article').filter({ has: page.getByRole('heading', { name, exact: true }) })

test('creates a model with quantities, searching items without accents', async ({ page }) => {
  await page.getByRole('button', { name: 'Novo modelo' }).click()
  const dialog = page.getByRole('dialog', { name: 'Novo modelo' })
  await dialog.getByLabel('Nome do modelo').fill('Janela Basculante')
  await pickItem(page, dialog, 'vidro b', 'Vidro B')
  await pickItem(page, dialog, 'instalacao padrao', 'Kit de instalação padrão')
  await pickItem(page, dialog, 'pux', 'Puxador')
  await dialog.getByLabel('Quantidade de Puxador').fill('2')
  await dialog.getByRole('button', { name: 'Salvar modelo' }).click()

  await expect(dialog).toBeHidden()
  await expect(page.getByRole('tab', { name: 'Modelos (5)' })).toBeVisible()
  const chips = card(page, 'Janela Basculante').getByRole('listitem')
  await expect(chips).toHaveText(['Vidro B', 'Kit de instalação padrão', 'Puxador × 2'])

  await page.reload()
  await page.getByRole('tab', { name: 'Modelos (5)' }).click()
  await expect(card(page, 'Janela Basculante').getByRole('listitem')).toHaveText(['Vidro B', 'Kit de instalação padrão', 'Puxador × 2'])
})

test('edits a model: removes an item and sets a fixed price', async ({ page }) => {
  await page.getByRole('button', { name: 'Editar Janela Padrão' }).click()
  const dialog = page.getByRole('dialog', { name: 'Editar modelo' })
  await dialog.getByRole('button', { name: 'Remover Fechadura/trinco' }).click()
  await dialog.getByLabel('Preço fechado (opcional)').fill('1.250,00')
  await dialog.getByRole('button', { name: 'Salvar modelo' }).click()

  await expect(dialog).toBeHidden()
  const padrao = card(page, 'Janela Padrão')
  await expect(padrao.getByRole('listitem')).toHaveText(['Vidro A', 'Kit de instalação padrão'])
  await expect(padrao).toContainText('Preço fechado: R$ 1.250,00')
})

test('refuses a model without items', async ({ page }) => {
  await page.getByRole('button', { name: 'Novo modelo' }).click()
  const dialog = page.getByRole('dialog', { name: 'Novo modelo' })
  await dialog.getByLabel('Nome do modelo').fill('Vazio')
  await dialog.getByRole('button', { name: 'Salvar modelo' }).click()
  await expect(dialog.getByText('Adicione pelo menos um item.')).toBeVisible()
})
