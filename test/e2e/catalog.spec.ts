import { expect, test } from '@playwright/test'

// Each Playwright test gets a new browser context, so localStorage starts empty.

test('shows the sample catalog on first use', async ({ page }) => {
  await page.goto('/cadastros')

  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Modelos (4)' })).toBeVisible()

  const vidroA = page.getByRole('row').filter({ hasText: 'Vidro A' })
  await expect(vidroA).toContainText('Por m²')
  await expect(vidroA).toContainText('R$ 180,00 / m²')
  await expect(page.getByRole('row').filter({ hasText: 'Puxador' })).toContainText('R$ 18,00 / un')
  await expect(page.getByText('Valores fictícios para demonstração.')).toBeVisible()

  await page.getByRole('tab', { name: 'Modelos (4)' }).click()
  const stanley = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Janela Stanley', exact: true }) })
  await expect(stanley.getByRole('listitem').filter({ hasText: 'Roldanas × 4' })).toBeVisible()
})

test('the items table scrolls inside its own box, not the page', async ({ page }) => {
  await page.goto('/cadastros')
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()

  const pageOverflows = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(pageOverflows).toBe(false)
})
