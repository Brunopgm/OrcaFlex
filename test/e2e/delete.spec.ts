import { expect, test } from './helpers/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/cadastros')
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
})

test('deletes an unused item only after confirmation', async ({ page }) => {
  await page.getByRole('button', { name: 'Excluir Puxador' }).click()
  const dialog = page.getByRole('dialog', { name: 'Excluir item?' })
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()

  await page.getByRole('button', { name: 'Excluir Puxador' }).click()
  await dialog.getByRole('button', { name: 'Excluir' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('tab', { name: 'Itens (8)' })).toBeVisible()
  await expect(page.getByRole('row').filter({ hasText: 'Puxador' })).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('tab', { name: 'Itens (8)' })).toBeVisible()
})

test('blocks deleting an item used by models and names them', async ({ page }) => {
  await page.getByRole('button', { name: 'Excluir Vidro A' }).click()
  const dialog = page.getByRole('dialog', { name: 'Excluir item?' })
  await expect(dialog.getByRole('alert')).toHaveText(
    'Este item não pode ser excluído porque é usado nos modelos: Janela Padrão, Janela Versolik, Janela Stanley, Janela Stanley com tela.'
  )
  await expect(dialog.getByRole('button', { name: 'Excluir', exact: true })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Fechar' }).first().click()
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
})

test('the delete check uses the latest saved catalog, not the copy on screen', async ({ page }) => {
  // Remove every model behind this tab's back (same tab, so no storage event): the list on
  // screen still shows them, but deleting Vidro A must no longer be blocked.
  await page.evaluate(() => {
    const stored = JSON.parse(localStorage.getItem('orcaflex.catalog')!)
    stored.data.models = []
    localStorage.setItem('orcaflex.catalog', JSON.stringify(stored))
  })
  await expect(page.getByRole('tab', { name: 'Modelos (4)' })).toBeVisible()

  await page.getByRole('button', { name: 'Excluir Vidro A' }).click()
  const dialog = page.getByRole('dialog', { name: 'Excluir item?' })
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Excluir', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('tab', { name: 'Itens (8)' })).toBeVisible()
})

test('deletes a model after confirmation', async ({ page }) => {
  await page.getByRole('tab', { name: 'Modelos (4)' }).click()
  await page.getByRole('button', { name: 'Excluir Janela Versolik' }).click()
  await page.getByRole('dialog', { name: 'Excluir modelo?' }).getByRole('button', { name: 'Excluir' }).click()
  await expect(page.getByRole('tab', { name: 'Modelos (3)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Janela Versolik' })).toHaveCount(0)
})
