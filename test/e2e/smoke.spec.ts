import { expect, test } from '@playwright/test'

test('home page loads without horizontal scroll', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'OrcaFlex' })).toBeVisible()

  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  )
  expect(overflows).toBe(false)
})
