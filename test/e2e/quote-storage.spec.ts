import { expect, test } from './helpers/test'
import type { BrowserContext, Page } from '@playwright/test'
import { sampleCatalog } from '../support/sample-catalog'
import { lineFromModel, newDraftLine } from '../../shared/quotes/snapshot'

const QUOTES_KEY = 'orcaflex.quotes'
const QUOTES_BACKUP_KEY = 'orcaflex.quotes.backup'
const DRAFT_KEY = 'orcaflex.draft'
const DRAFT_BACKUP_KEY = 'orcaflex.draft.backup'
const CATALOG_KEY = 'orcaflex.catalog'
const CATALOG_BACKUP_KEY = 'orcaflex.catalog.backup'

const CATALOG_VALUE = JSON.stringify({ version: 1, data: sampleCatalog() })

/** Fictitious customer only: Maria Souza, 2 × Janela Padrão 1,00 × 1,20 m = R$ 586,00. */
function validDraftValue() {
  const catalog = sampleCatalog()
  const padrao = catalog.models.find(model => model.id === 'model-padrao')!
  const line = { ...newDraftLine(lineFromModel(padrao, catalog.items), 'line-padrao'), quantityText: '2', widthText: '1,00', lengthText: '1,20' }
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

test('unreadable saved quotes: backup kept, only the quotes reset, saving works again', async ({ page }) => {
  await seed(page, { [QUOTES_KEY]: '{broken', [DRAFT_KEY]: validDraftValue(), [CATALOG_KEY]: CATALOG_VALUE })
  await page.goto('/orcamentos')

  await expect(page.getByRole('alert').filter({ hasText: 'Os orçamentos salvos neste navegador não puderam ser lidos.' })).toBeVisible()
  expect(await stored(page, QUOTES_BACKUP_KEY)).toBe('{broken')
  await expect(nameField(page)).toHaveValue('Maria Souza')

  await page.getByRole('button', { name: 'Salvar orçamento' }).click()
  await expect(savedToast(page, 1)).toBeVisible()
  expect(JSON.parse((await stored(page, QUOTES_KEY))!).data.quotes).toHaveLength(1)

  await page.goto('/cadastros')
  await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
  expect(await stored(page, CATALOG_KEY)).toBe(CATALOG_VALUE)
  expect(await stored(page, CATALOG_BACKUP_KEY)).toBeNull()
})

test('saved quotes backup cannot be written: banner, saving off, quotes untouched', async ({ page }) => {
  await page.addInitScript(([key, value]) => {
    localStorage.setItem(key!, value!)
  }, [QUOTES_KEY, '{broken'])
  await page.addInitScript(failWritesTo, QUOTES_BACKUP_KEY)
  await seed(page, { [DRAFT_KEY]: validDraftValue() })
  await page.goto('/orcamentos')

  await expect(page.getByRole('alert').filter({ hasText: 'Não é possível salvar orçamentos neste navegador no momento.' })).toBeVisible()
  await expect(nameField(page)).toHaveValue('Maria Souza')
  await expect(page.getByRole('button', { name: 'Salvar orçamento' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Salvar e enviar' })).toBeDisabled()
  expect(await stored(page, QUOTES_KEY)).toBe('{broken')
})

test('unreadable draft: backup kept, simulation starts empty, other data untouched', async ({ page }) => {
  const quotesValue = JSON.stringify({ version: 1, data: { quotes: [] } })
  await seed(page, { [DRAFT_KEY]: '{broken', [QUOTES_KEY]: quotesValue, [CATALOG_KEY]: CATALOG_VALUE })
  await page.goto('/orcamentos')

  await expect(page.getByRole('alert').filter({ hasText: 'O orçamento em andamento guardado neste navegador não pôde ser lido.' })).toBeVisible()
  expect(await stored(page, DRAFT_BACKUP_KEY)).toBe('{broken')
  await expect(nameField(page)).toHaveValue('')
  await expect(page.locator('article')).toHaveCount(0)
  expect(await stored(page, QUOTES_KEY)).toBe(quotesValue)
  expect(await stored(page, CATALOG_KEY)).toBe(CATALOG_VALUE)
  expect(await stored(page, QUOTES_BACKUP_KEY)).toBeNull()
  expect(await stored(page, CATALOG_BACKUP_KEY)).toBeNull()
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
  expect(JSON.parse((await stored(page, QUOTES_KEY))!).data.quotes).toHaveLength(1)
  // The stored draft still holds the saved quote: warn not to save it twice after a reload.
  await expect(page.getByRole('alert').filter({ hasText: 'O orçamento 1 foi salvo, mas a simulação não pôde ser apagada' })).toBeVisible()
})

test('two tabs number quotes from the latest stored data', async ({ context }) => {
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
  expect(JSON.parse((await stored(second, QUOTES_KEY))!).data.quotes).toHaveLength(2)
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
