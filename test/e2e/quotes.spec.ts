import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** Fictitious customer data only. */
async function fillCustomer(page: Page) {
  await page.getByLabel('Nome', { exact: true }).fill('Maria Souza')
  await page.getByLabel('Telefone').fill('11900000001')
  await page.getByLabel('E-mail (opcional)').click()
}

test('the simulation keeps the quote in progress after a reload', async ({ page }) => {
  await page.goto('/orcamentos')
  await expect(page.getByRole('tab', { name: 'Simulação' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tab', { name: 'Orçamentos salvos' })).toBeVisible()
  await expect(page.getByText('O orçamento em andamento fica guardado neste navegador até você salvar ou limpar.')).toBeVisible()
  await expect(page.getByLabel('Data do orçamento (automática)')).toHaveValue(/^\d{2}\/\d{2}\/\d{4}$/)

  await fillCustomer(page)
  await expect(page.getByLabel('Telefone')).toHaveValue('(11) 90000-0001')

  await page.reload()
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Maria Souza')
  await expect(page.getByLabel('Telefone')).toHaveValue('(11) 90000-0001')
})

test('the saved quotes tab is a placeholder for now', async ({ page }) => {
  await page.goto('/orcamentos')
  await page.getByRole('tab', { name: 'Orçamentos salvos' }).click()
  await expect(page.getByText('A lista de orçamentos salvos chega na próxima etapa.')).toBeVisible()
})
