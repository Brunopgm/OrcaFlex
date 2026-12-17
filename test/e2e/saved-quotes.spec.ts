import { expect, test } from './helpers/test'
import { expectResponsive } from './helpers/responsive'
import { seedQuotes, setItemPrice, storedQuotes } from './helpers/backend'
import type { Locator, Page } from '@playwright/test'
import { sampleCatalog } from '../support/sample-catalog'
import { lineFromModel } from '../../shared/quotes/snapshot'
import { priceLine, quoteTotal } from '../../shared/quotes/pricing'
import type { Quote, QuoteLine } from '../../shared/quotes/types'
import { withMeasures } from '../support/measures'

const CREATED_AT = '2026-12-12T15:00:00.000Z'

const catalog = sampleCatalog()

function line(modelId: string, id: string, quantity: number, widthCm: number, lengthCm: number): QuoteLine {
  const model = catalog.models.find(entry => entry.id === modelId)!
  return withMeasures({ ...lineFromModel(model, catalog.items), id, quantity }, widthCm, lengthCm)
}

/** Fictitious customers only. Quote 3 is the layout example: R$ 1.027,00. */
function quote(number: number, name: string, phone: string, lines: QuoteLine[]): Quote {
  const totalCents = quoteTotal(lines.map(entry => priceLine(entry)!.subtotalCents)).totalCents
  return { id: `quote-${number}`, number, createdAt: CREATED_AT, customer: { name, phone }, lines, totalCents, revision: 1 }
}

const QUOTES = [
  quote(1, 'Ana Pereira', '1130000001', [line('model-versolik', 'line-a', 1, 120, 150)]),
  quote(2, 'Carlos Lima', '11900000002', [line('model-padrao', 'line-c', 3, 100, 120)]),
  quote(3, 'Maria Souza', '11900000001', [line('model-padrao', 'line-1', 2, 100, 120), line('model-versolik', 'line-2', 1, 120, 150)])
]

async function openSaved(page: Page) {
  await page.goto('/orcamentos')
  await page.getByRole('tab', { name: 'Histórico' }).click()
  await expect(page.getByRole('table')).toBeVisible()
}

const rows = (page: Page) => page.getByRole('table').locator('tbody tr')
const filter = (page: Page) => page.getByLabel('Filtrar por nome ou telefone')

async function openQuote(page: Page, number: number): Promise<Locator> {
  await page.getByRole('button', { name: `Editar orçamento ${number}` }).click()
  const dialog = page.getByRole('dialog', { name: `Orçamento ${number}` })
  await expect(dialog).toBeVisible()
  return dialog
}

/** What a tab does when the user comes back to it: reload the saved lists from the server. */
async function comeBackTo(page: Page) {
  await page.bringToFront()
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
}

test.beforeEach(async () => {
  await seedQuotes(QUOTES)
})

test('lists the saved quotes newest first and filters by name or phone', async ({ page }) => {
  await openSaved(page)
  await expect(rows(page)).toHaveText([/^3\s*Maria Souza\s*R\$ 1\.027,00/, /^2\s*Carlos Lima\s*R\$ 879,00/, /^1\s*Ana Pereira\s*R\$ 441,00/])

  await filter(page).fill('MÁRIA')
  await expect(rows(page)).toHaveText([/Maria Souza/])

  await filter(page).fill('(11) 90000-0002')
  await expect(rows(page)).toHaveText([/Carlos Lima/])

  await filter(page).fill('3000 0001')
  await expect(rows(page)).toHaveText([/Ana Pereira/])

  await filter(page).fill('+55 11 90000-0001')
  await expect(rows(page)).toHaveText([/Maria Souza/])

  await filter(page).fill('Pedro')
  await expect(page.getByRole('status').filter({ hasText: 'Nenhum orçamento encontrado com este nome ou telefone.' })).toBeVisible()
  await expect(page.getByRole('table')).toBeHidden()

  await filter(page).fill('')
  await expect(rows(page)).toHaveCount(3)
})

test('edits a saved quote: old lines keep their prices, a new product uses today\'s', async ({ page }) => {
  // Vidro A costs R$ 200,00 / m² now (R$ 180,00 when the quote was saved).
  await setItemPrice('item-vidro-a', 20000)

  await openSaved(page)
  const dialog = await openQuote(page, 3)
  await expect(dialog.getByText('Criado em 12/12/2026')).toBeVisible()
  await expect(dialog.getByLabel('Telefone')).toHaveValue('(11) 90000-0001')
  await expect(dialog.getByTestId('edit-total')).toContainText('R$ 1.027,00')

  await dialog.getByLabel('Nome').fill('Maria S. Souza')

  await dialog.getByRole('button', { name: 'Editar Janela Padrão' }).click()
  const product = page.getByRole('dialog', { name: 'Editar produto' })
  await product.getByRole('textbox', { name: 'quantidade deste produto', exact: true }).fill('3')
  await expect(product.getByTestId('subtotal')).toContainText('R$ 879,00')
  await product.getByRole('button', { name: 'Salvar produto' }).click()

  await page.getByRole('dialog', { name: 'Orçamento 3' }).getByRole('button', { name: 'Adicionar produto' }).click()
  const adding = page.getByRole('dialog', { name: 'Adicionar produto' })
  await adding.getByRole('button', { name: 'Modelo fechado' }).click()
  await adding.getByRole('button', { name: 'Adicionar Janela Padrão' }).click()
  await expect(adding).toBeHidden()
  const added = page.getByRole('dialog', { name: 'Editar produto' })
  await added.getByLabel('Largura').fill('1,00')
  await added.getByLabel('Comprimento').fill('1,20')
  await expect(added.getByTestId('subtotal')).toContainText('R$ 317,00')
  await added.getByRole('button', { name: 'Salvar produto' }).click()

  const edited = page.getByRole('dialog', { name: 'Orçamento 3' })
  await expect(edited.getByTestId('product-row')).toHaveCount(3)
  await expect(edited.getByTestId('edit-total')).toContainText('R$ 1.637,00')
  await edited.getByRole('button', { name: 'Salvar alterações' }).click()

  await expect(page.getByText('Orçamento 3 atualizado.', { exact: true })).toBeVisible()
  await expect(edited).toBeHidden()
  await expect(rows(page).first()).toHaveText(/^3\s*Maria S\. Souza\s*R\$ 1\.637,00/)

  const saved = (await storedQuotes()).find(entry => entry.number === 3)!
  expect(saved).toMatchObject({ id: 'quote-3', number: 3, createdAt: CREATED_AT, revision: 2, totalCents: 163700 })
  expect(saved.lines[0]!.items.find(item => item.itemId === 'item-vidro-a')!.priceCents).toBe(18000)
  expect(saved.lines[2]!.items.find(item => item.itemId === 'item-vidro-a')!.priceCents).toBe(20000)
})

test('keeps at least one product and refuses an invalid customer', async ({ page }) => {
  await openSaved(page)
  const dialog = await openQuote(page, 3)
  await dialog.getByRole('button', { name: 'Remover Janela Versolik' }).click()
  await expect(dialog.getByRole('button', { name: 'Remover Janela Padrão' })).toBeDisabled()
  await expect(dialog.getByText('O orçamento precisa ter pelo menos um produto.')).toBeVisible()

  await dialog.getByLabel('Telefone').fill('9000')
  await dialog.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(dialog.getByText('Informe o telefone com DDD, ex.: (11) 90000-0001.')).toBeVisible()

  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(dialog).toBeHidden()
  await expect(rows(page).first()).toHaveText(/R\$ 1\.027,00/)
  expect((await storedQuotes()).find(entry => entry.number === 3)!.revision).toBe(1)
})

test('refuses a stale edit and refreshes the list when coming back after another tab saves', async ({ page, context }) => {
  await openSaved(page)
  const first = await openQuote(page, 2)
  await first.getByLabel('Nome').fill('Carlos A. Lima')

  const other = await context.newPage()
  await openSaved(other)
  const second = await openQuote(other, 2)
  await second.getByLabel('Nome').fill('Carlos B. Lima')
  await second.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(other.getByText('Orçamento 2 atualizado.', { exact: true })).toBeVisible()

  await first.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(first.getByRole('alert').filter({ hasText: 'Este orçamento foi alterado por outra pessoa ou em outra aba.' })).toBeVisible()
  await expect(first.getByLabel('Nome')).toHaveValue('Carlos A. Lima')

  await first.getByRole('button', { name: 'Cancelar' }).click()
  await expect(rows(page).nth(1)).toHaveText(/Carlos B\. Lima/)

  // The list here refreshes when the user comes back after the other tab saves again.
  const again = await openQuote(other, 1)
  await again.getByLabel('Nome').fill('Ana P. Pereira')
  await again.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(other.getByText('Orçamento 1 atualizado.', { exact: true })).toBeVisible()
  await comeBackTo(page)
  await expect(rows(page).nth(2)).toHaveText(/Ana P\. Pereira/)
})

test('saving without changes writes nothing and keeps the revision', async ({ page }) => {
  await openSaved(page)
  const before = await storedQuotes()
  const dialog = await openQuote(page, 3)
  await dialog.getByLabel('Nome').fill('Maria S. Souza')
  await dialog.getByLabel('Nome').fill('Maria Souza')
  await dialog.getByRole('button', { name: 'Salvar alterações' }).click()
  await expect(page.getByText('Nenhuma alteração no orçamento 3.', { exact: true })).toBeVisible()
  await expect(dialog).toBeHidden()
  expect(await storedQuotes()).toEqual(before)
})

test('saved list, edit dialog and product view fit every screen', async ({ page }) => {
  await openSaved(page)
  await expectResponsive(page)

  await filter(page).fill('Pedro')
  await expect(page.getByRole('status').filter({ hasText: 'Nenhum orçamento encontrado' })).toBeVisible()
  await expectResponsive(page)
  await filter(page).fill('')

  const dialog = await openQuote(page, 3)
  await expectResponsive(page)
  await dialog.getByRole('button', { name: 'Editar Janela Padrão' }).click()
  await expect(page.getByRole('dialog', { name: 'Editar produto' })).toBeVisible()
  await expectResponsive(page)
})
