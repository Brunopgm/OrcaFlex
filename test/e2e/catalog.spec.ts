import { expect, test } from './helpers/test'

// Each Playwright test gets a new browser context; helpers/test.ts saves the layout catalog first.

test.describe('a browser that never used the app', () => {
  test.use({ layoutCatalog: false })

  test('starts with an empty catalog, saved in localStorage', async ({ page }) => {
    await page.goto('/cadastros')

    await expect(page.getByRole('tab', { name: 'Itens (0)' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Modelos (0)' })).toBeVisible()
    await expect(page.getByText('Nenhum item cadastrado.')).toBeVisible()
    const stored = await page.evaluate(() => localStorage.getItem('orcaflex.catalog'))
    expect(JSON.parse(stored!)).toEqual({ version: 1, data: { items: [], models: [] } })
  })

  test('the add-product dialog points to Cadastros', async ({ page }) => {
    await page.goto('/orcamentos')
    await page.getByRole('button', { name: 'Adicionar produto' }).click()
    await expect(page.getByText('O cadastro está vazio.')).toBeVisible()
  })
})

test('shows the saved catalog with prices and model items', async ({ page }) => {
  await page.goto('/cadastros')

  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Modelos (4)' })).toBeVisible()

  const vidroA = page.getByRole('row').filter({ hasText: 'Vidro A' })
  await expect(vidroA).toContainText('Por m²')
  await expect(vidroA).toContainText('R$ 180,00 / m²')
  await expect(page.getByRole('row').filter({ hasText: 'Puxador' })).toContainText('R$ 18,00 / un')
  await expect(page.getByText(/fictícios/)).toHaveCount(0)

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
