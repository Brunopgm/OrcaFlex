import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { expectResponsive } from './helpers/responsive'

async function openCadastros(page: Page) {
  await page.goto('/cadastros')
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
}

test('Orçamentos and the navigation', async ({ page }) => {
  await page.goto('/orcamentos')
  await expect(page.getByRole('heading', { name: 'Orçamentos', level: 1 })).toBeVisible()
  await expectResponsive(page)

  const menu = page.getByRole('button', { name: 'Abrir menu' })
  if (await menu.isVisible()) {
    await menu.click()
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible()
    await expectResponsive(page)
  }
})

test('Cadastros, both tabs', async ({ page }) => {
  await openCadastros(page)
  await expectResponsive(page)
  await page.getByRole('tab', { name: 'Modelos (4)' }).click()
  await expect(page.getByRole('button', { name: 'Novo modelo' })).toBeVisible()
  await expectResponsive(page)
})

test('item dialogs', async ({ page }) => {
  await openCadastros(page)
  await page.getByRole('button', { name: 'Novo item' }).click()
  const dialog = page.getByRole('dialog', { name: 'Novo item' })
  await dialog.getByRole('button', { name: 'Salvar item' }).click()
  await expect(dialog.getByText('Informe o nome do item.')).toBeVisible()
  await expectResponsive(page)
  await dialog.getByRole('button', { name: 'Cancelar' }).click()

  await page.getByRole('button', { name: 'Editar Vidro A' }).click()
  await expect(page.getByRole('dialog', { name: 'Editar item' })).toBeVisible()
  await expectResponsive(page)
})

test('model dialogs and the item picker', async ({ page }) => {
  await openCadastros(page)
  await page.getByRole('tab', { name: 'Modelos (4)' }).click()
  await page.getByRole('button', { name: 'Editar Janela Stanley com tela' }).click()
  const dialog = page.getByRole('dialog', { name: 'Editar modelo' })
  await expect(dialog).toBeVisible()
  await expectResponsive(page)

  await dialog.getByRole('button', { name: 'Adicionar item' }).click()
  await expect(page.getByPlaceholder('Buscar item')).toBeVisible()
  await expectResponsive(page)
})

test('delete dialogs', async ({ page }) => {
  await openCadastros(page)
  await page.getByRole('button', { name: 'Excluir Puxador' }).click()
  await expect(page.getByRole('dialog', { name: 'Excluir item?' })).toBeVisible()
  await expectResponsive(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()

  await page.getByRole('button', { name: 'Excluir Vidro A' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  await expectResponsive(page)
})

test('storage warning', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('orcaflex.catalog', '{broken')
      sessionStorage.setItem('seeded', '1')
    }
  })
  await page.goto('/cadastros')
  await expect(page.getByRole('alert')).toBeVisible()
  await expectResponsive(page)
})
