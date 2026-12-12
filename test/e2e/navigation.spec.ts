import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** Below 768 px the links live in the ☰ menu; from 768 px on, in the sidebar. */
async function openNavigation(page: Page) {
  if ((page.viewportSize()?.width ?? 0) < 768) await page.getByRole('button', { name: 'Abrir menu' }).click()
}

test('moves between Orçamentos and Cadastros', async ({ page }) => {
  await page.goto('/orcamentos')

  await openNavigation(page)
  await page.getByRole('link', { name: 'Cadastro de itens' }).click()
  await expect(page).toHaveURL(/\/cadastros$/)
  await expect(page.getByRole('heading', { name: 'Cadastros', level: 1 })).toBeVisible()
  await expect(page).toHaveTitle('Cadastros · OrcaFlex')

  await openNavigation(page)
  const orcamentos = page.getByRole('link', { name: 'Orçamentos' })
  await orcamentos.click()
  await expect(page).toHaveURL(/\/orcamentos$/)
  await expect(page.getByRole('heading', { name: 'Orçamentos', level: 1 })).toBeVisible()

  await openNavigation(page)
  await expect(page.getByRole('link', { name: 'Orçamentos' })).toHaveAttribute('aria-current', 'page')
})

test('has no "Sair" link before login exists', async ({ page }) => {
  await page.goto('/cadastros')
  await openNavigation(page)
  await expect(page.getByText('Sair')).toHaveCount(0)
})
