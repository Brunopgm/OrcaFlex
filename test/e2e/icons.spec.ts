import { expect, test } from './helpers/test'
import type { Locator, Page } from '@playwright/test'

/** Every request that leaves the app's own origin while the page is used. */
function watchExternalRequests(page: Page, baseURL: string) {
  const origin = new URL(baseURL).origin
  const external: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== origin) external.push(request.url())
  })
  return external
}

/** An icon is drawn as a CSS mask; without its icon data it has none. */
async function hasIcon(button: Locator) {
  const icon = button.locator('.iconify, [class*="i-lucide-"]').first()
  return icon.evaluate(element => getComputedStyle(element).maskImage.startsWith('url('))
}

test('icons come with the app: nothing is fetched from another site', async ({ page, baseURL }) => {
  const external = watchExternalRequests(page, baseURL!)

  await page.goto('/orcamentos')
  const addProduct = page.getByRole('button', { name: 'Adicionar produto' })
  await expect(addProduct).toBeVisible()
  await expect.poll(() => hasIcon(addProduct)).toBe(true)
  await addProduct.click()
  await expect(page.getByRole('dialog', { name: 'Adicionar produto' })).toBeVisible()
  await expect.poll(() => hasIcon(page.getByRole('dialog').getByRole('button').first())).toBe(true)
  await page.keyboard.press('Escape')

  await page.goto('/cadastros')
  const edit = page.getByRole('button', { name: 'Editar Vidro A' })
  await expect(edit).toBeVisible()
  await expect.poll(() => hasIcon(edit)).toBe(true)

  // Give any late icon request time to show up.
  await page.waitForLoadState('networkidle')
  expect(external).toEqual([])
})
