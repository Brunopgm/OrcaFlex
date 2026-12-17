import { expect, test } from './helpers/test'
import type { BrowserContext, Page } from '@playwright/test'
import { sampleCatalog } from '../support/sample-catalog'
import { lineFromModel } from '../../shared/quotes/snapshot'
import { storedQuotes } from './helpers/backend'

// The quote being built stays in this browser (orcaflex.draft); saved quotes go to the server.

const DRAFT_KEY = 'orcaflex.draft'
const DRAFT_BACKUP_KEY = 'orcaflex.draft.backup'

/**
 * Fictitious customer only: Maria Souza, 2 × Janela Padrão 1,00 × 1,20 m = R$ 586,00.
 * Stored as a v1 draft (one width × length on the line, before step 9): the app converts it on read.
 */
function validDraftValue() {
  const catalog = sampleCatalog()
  const padrao = catalog.models.find(model => model.id === 'model-padrao')!
  const line = { ...lineFromModel(padrao, catalog.items), id: 'line-padrao', quantityText: '2', widthText: '1,00', lengthText: '1,20' }
  return JSON.stringify({ version: 1, data: { customer: { name: 'Maria Souza', phone: '(11) 90000-0001', email: '' }, lines: [line] } })
}

/** Stores the given values before the page loads, once per tab, so reloads keep later edits. */
async function seed(target: Page | BrowserContext, values: Record<string, string>) {
  await target.addInitScript((entries) => {
    if (!sessionStorage.getItem('seeded')) {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
      sessionStorage.setItem('seeded', '1')
    }
  }, values)
}

/** Makes every write to `key` fail as if the browser storage were full. */
function failWritesTo(key: string) {
  const setItem = Storage.prototype.setItem
  Storage.prototype.setItem = function (name: string, value: string) {
    if (name === key) throw new DOMException('full', 'QuotaExceededError')
    return setItem.call(this, name, value)
  }
}

const stored = (page: Page, key: string) => page.evaluate(name => localStorage.getItem(name), key)
const nameField = (page: Page) => page.getByLabel('Nome', { exact: true })
const savedToast = (page: Page, number: number) => page.getByText(`Orçamento ${number} salvo.`, { exact: true })

test('unreadable draft: backup kept, simulation starts empty, server data untouched', async ({ page }) => {
  await seed(page, { [DRAFT_KEY]: '{broken' })
  await page.goto('/orcamentos')

  await expect(page.getByRole('alert').filter({ hasText: 'O orçamento em andamento guardado neste navegador não pôde ser lido.' })).toBeVisible()
  expect(await stored(page, DRAFT_BACKUP_KEY)).toBe('{broken')
  await expect(nameField(page)).toHaveValue('')
  await expect(page.locator('article')).toHaveCount(0)

  await page.getByRole('button', { name: 'Adicionar produto' }).click()
  const adding = page.getByRole('dialog', { name: 'Adicionar produto' })
  await adding.getByRole('button', { name: 'Modelo fechado' }).click()
  await expect(adding.getByRole('button', { name: 'Adicionar Janela Padrão' })).toBeVisible()
})

test('a failed draft write warns without blocking, and the quote can still be saved', async ({ page }) => {
  await seed(page, { [DRAFT_KEY]: validDraftValue() })
  await page.goto('/orcamentos')
  await expect(nameField(page)).toHaveValue('Maria Souza')
  await page.evaluate(failWritesTo, DRAFT_KEY)

  const warning = page.getByRole('status').filter({ hasText: 'Não foi possível guardar a última alteração neste navegador.' })
  await expect(warning).toBeHidden()
  await nameField(page).fill('Joana Lima')
  await expect(warning).toBeVisible()
  expect(JSON.parse((await stored(page, DRAFT_KEY))!).data.customer.name).toBe('Maria Souza')

  await page.getByRole('button', { name: 'Salvar orçamento' }).click()
  await expect(savedToast(page, 1)).toBeVisible()
  expect(await storedQuotes()).toHaveLength(1)
  // The stored draft still holds the saved quote: warn not to save it twice after a reload.
  await expect(page.getByRole('alert').filter({ hasText: 'O orçamento 1 foi salvo, mas a simulação não pôde ser apagada' })).toBeVisible()
})

test('the server numbers quotes: two tabs never get the same number', async ({ context }) => {
  await seed(context, { [DRAFT_KEY]: validDraftValue() })
  const first = await context.newPage()
  const second = await context.newPage()
  await first.goto('/orcamentos')
  await second.goto('/orcamentos')
  await expect(first.getByTestId('total')).toContainText('R$ 586,00')
  await expect(second.getByTestId('total')).toContainText('R$ 586,00')

  await first.getByRole('button', { name: 'Salvar orçamento' }).click()
  await expect(savedToast(first, 1)).toBeVisible()

  // The second tab opened before the first one saved, and still shows its own quote.
  await expect(nameField(second)).toHaveValue('Maria Souza')
  await second.getByRole('button', { name: 'Salvar orçamento' }).click()
  await expect(savedToast(second, 2)).toBeVisible()
  expect((await storedQuotes()).map(quote => quote.number)).toEqual([1, 2])
})

test('another tab never replaces the screen; a tab restores the last stored draft when it opens', async ({ context }) => {
  const first = await context.newPage()
  const second = await context.newPage()
  await first.goto('/orcamentos')
  await second.goto('/orcamentos')

  await nameField(second).fill('Joana Lima')
  await expect.poll(async () => JSON.parse((await stored(second, DRAFT_KEY)) ?? 'null')?.data.customer.name).toBe('Joana Lima')

  await nameField(first).fill('Maria Souza')
  await expect.poll(async () => JSON.parse((await stored(first, DRAFT_KEY)) ?? 'null')?.data.customer.name).toBe('Maria Souza')
  await expect(nameField(second)).toHaveValue('Joana Lima')

  // Last write wins: reopening the second tab shows the first tab's draft.
  await second.reload()
  await expect(nameField(second)).toHaveValue('Maria Souza')
})
