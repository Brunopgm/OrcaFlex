import { expect, test } from '@playwright/test'

test('home page loads, asks not to be indexed and has no horizontal scroll', async ({ page }) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'OrcaFlex' })).toBeVisible()
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')

  const overflows = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  )
  expect(overflows).toBe(false)
})
