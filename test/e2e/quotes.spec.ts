import { expect, test } from './helpers/test'
import type { Locator, Page } from '@playwright/test'
import { sampleCatalog } from '../support/sample-catalog'
import { lineFromModel, newDraftLine } from '../../shared/quotes/snapshot'

/** Fictitious customer data only. */
async function fillCustomer(page: Page) {
  await page.getByLabel('Nome', { exact: true }).fill('Maria Souza')
  await page.getByLabel('Telefone').fill('11900000001')
  await page.getByLabel('E-mail (opcional)').click()
}

test('the simulation keeps the quote in progress after a reload', async ({ page }) => {
  await page.goto('/orcamentos')
  await expect(page.getByRole('tab', { name: 'Simulação' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tab', { name: 'Orçamentos salvos' })).toBeVisible()
  await expect(page.getByText('O orçamento em andamento fica guardado neste navegador até você salvar ou limpar.')).toBeVisible()
  await expect(page.getByLabel('Data do orçamento (automática)')).toHaveValue(/^\d{2}\/\d{2}\/\d{4}$/)

  await fillCustomer(page)
  await expect(page.getByLabel('Telefone')).toHaveValue('(11) 90000-0001')

  await page.reload()
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Maria Souza')
  await expect(page.getByLabel('Telefone')).toHaveValue('(11) 90000-0001')
})

test('the saved quotes tab is a placeholder for now', async ({ page }) => {
  await page.goto('/orcamentos')
  await page.getByRole('tab', { name: 'Orçamentos salvos' }).click()
  await expect(page.getByText('A lista de orçamentos salvos chega na próxima etapa.')).toBeVisible()
})

const DRAFT_KEY = 'orcaflex.draft'

function padraoLine(id = 'line-padrao') {
  const catalog = sampleCatalog()
  const padrao = catalog.models.find(model => model.id === 'model-padrao')!
  return newDraftLine(lineFromModel(padrao, catalog.items), id)
}

/** Stores a draft before the page loads (once, so reloads keep edits). */
async function seedDraft(page: Page, draft: object) {
  await page.addInitScript(([key, value]) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem(key!, value!)
      sessionStorage.setItem('seeded', '1')
    }
  }, [DRAFT_KEY, JSON.stringify({ version: 1, data: draft })])
}

/** Stores a draft with one Janela Padrão line, no customer and no measurements. */
async function seedPadraoLine(page: Page) {
  await seedDraft(page, { customer: { name: '', phone: '', email: '' }, lines: [padraoLine()] })
}

test('a line card prices quantity and measurements', async ({ page }) => {
  await seedPadraoLine(page)
  await page.goto('/orcamentos')
  const card = page.getByRole('article', { name: 'Janela Padrão' })
  await expect(card).toBeVisible()

  await expect(card.getByRole('button', { name: 'Diminuir quantidade' })).toBeDisabled()
  await expect(card.getByTestId('subtotal')).toContainText('—')
  await expect(page.getByText('O total considera só os produtos com quantidade e medidas válidas.')).toBeVisible()

  await card.locator('input[name="quantity"]').fill('2')
  await card.locator('input[name="width"]').fill('1,00')
  await card.locator('input[name="length"]').fill('1,20')
  await expect(card.getByTestId('subtotal')).toContainText('R$ 586,00')
  await expect(page.getByTestId('total')).toContainText('R$ 586,00')
  await expect(page.getByText('O total considera só os produtos com quantidade e medidas válidas.')).toBeHidden()

  await card.locator('input[name="quantity"]').fill('999')
  await expect(card.getByRole('button', { name: 'Aumentar quantidade' })).toBeDisabled()
  await expect(card.getByRole('button', { name: 'Diminuir quantidade' })).toBeEnabled()

  await card.locator('input[name="width"]').fill('1,234')
  await expect(card.getByTestId('subtotal')).toContainText('—')
  await expect(page.getByTestId('total')).toContainText('R$ 0,00')
  await expect(page.getByText('O total considera só os produtos com quantidade e medidas válidas.')).toBeVisible()
})

const lineCards = (page: Page, name: string) => page.locator('article').filter({ has: page.getByRole('heading', { name, exact: true }) })

async function openAddProduct(page: Page) {
  await page.getByRole('button', { name: 'Adicionar produto' }).click()
  const dialog = page.getByRole('dialog', { name: 'Adicionar produto' })
  await expect(dialog.getByText('Como você quer adicionar?')).toBeVisible()
  return dialog
}

async function addModel(page: Page, name: string) {
  const dialog = await openAddProduct(page)
  await dialog.getByRole('button', { name: 'Modelo fechado' }).click()
  await dialog.getByRole('button', { name: `Adicionar ${name}` }).click()
  await expect(dialog).toBeHidden()
}

async function fillMeasures(card: Locator, width: string, length: string) {
  await card.locator('input[name="width"]').fill(width)
  await card.locator('input[name="length"]').fill(length)
}

test('adds the same model twice as two lines', async ({ page }) => {
  await page.goto('/orcamentos')
  await addModel(page, 'Janela Padrão')
  await addModel(page, 'Janela Padrão')
  await expect(lineCards(page, 'Janela Padrão')).toHaveCount(2)
  await expect(page.getByRole('region', { name: 'Resumo' }).getByText('1 × Janela Padrão')).toHaveCount(2)
})

test('adds a custom product and prices it with the measurements', async ({ page }) => {
  await page.goto('/orcamentos')
  const dialog = await openAddProduct(page)
  await dialog.getByRole('button', { name: 'Personalizado' }).click()
  await dialog.getByLabel('Nome do produto').fill('Janela sob medida')
  for (const [search, item] of [['vidro b', 'Vidro B'], ['puxa', 'Puxador']] as const) {
    await dialog.getByRole('button', { name: 'Adicionar item' }).click()
    await dialog.getByRole('button', { name: 'Selecione um item' }).click()
    await page.getByPlaceholder('Filtrar por nome').fill(search)
    await page.getByRole('option').filter({ hasText: item }).click()
    await dialog.getByRole('button', { name: 'Confirmar item' }).click()
  }
  await dialog.getByLabel('Quantidade de Puxador').fill('2')
  await expect(dialog.getByTestId('unit-price-preview')).toContainText('R$ 36,00 + Vidro B por m²')
  await dialog.getByRole('button', { name: 'Adicionar ao orçamento' }).click()
  await expect(dialog).toBeHidden()

  await addModel(page, 'Janela Padrão')

  // Vidro B R$ 240,00/m² × 1,00 m² + 2 × Puxador R$ 18,00 = R$ 276,00
  const custom = lineCards(page, 'Janela sob medida')
  await fillMeasures(custom, '1,00', '1,00')
  await expect(custom.getByTestId('unit-price')).toContainText('R$ 276,00')
  await expect(custom.getByTestId('subtotal')).toContainText('R$ 276,00')

  // Janela Padrão: 2 × (R$ 180,00/m² × 1,20 m² + R$ 45,00 + R$ 32,00) = R$ 586,00
  const padrao = lineCards(page, 'Janela Padrão')
  await padrao.locator('input[name="quantity"]').fill('2')
  await fillMeasures(padrao, '1,00', '1,20')
  await expect(padrao.getByTestId('subtotal')).toContainText('R$ 586,00')

  await expect(page.getByTestId('total')).toContainText('R$ 862,00')
})

test('the layout example adds up to R$ 1.027,00', async ({ page }) => {
  await page.goto('/orcamentos')
  await addModel(page, 'Janela Padrão')
  await addModel(page, 'Janela Versolik')

  // Janela Padrão: 2 × 1,00 × 1,20 m = R$ 586,00
  const padrao = lineCards(page, 'Janela Padrão')
  await padrao.locator('input[name="quantity"]').fill('2')
  await fillMeasures(padrao, '1,00', '1,20')
  await expect(padrao.getByTestId('subtotal')).toContainText('R$ 586,00')

  // Janela Versolik: 1 × 1,20 × 1,50 m = R$ 441,00
  const versolik = lineCards(page, 'Janela Versolik')
  await fillMeasures(versolik, '1,20', '1,50')
  await expect(versolik.getByTestId('subtotal')).toContainText('R$ 441,00')

  await expect(page.getByTestId('total')).toContainText('R$ 1.027,00')
})

test('customer messages show when a field is left', async ({ page }) => {
  await page.goto('/orcamentos')
  await page.getByLabel('Telefone').fill('9000')
  await page.getByLabel('E-mail (opcional)').click()
  await expect(page.getByText('Informe o telefone com DDD, ex.: (11) 90000-0001.')).toBeVisible()
  await expect(page.getByText('Informe o nome do cliente.')).toBeHidden()
})

test('a line keeps the prices it was added with', async ({ page }) => {
  await page.goto('/orcamentos')
  await addModel(page, 'Janela Padrão')
  // R$ 180,00/m² × 1,00 m² + R$ 45,00 + R$ 32,00
  await fillMeasures(lineCards(page, 'Janela Padrão'), '1,00', '1,00')
  await expect(lineCards(page, 'Janela Padrão').getByTestId('subtotal')).toContainText('R$ 257,00')

  await page.goto('/cadastros')
  await page.getByRole('button', { name: 'Editar Vidro A' }).click()
  const edit = page.getByRole('dialog', { name: 'Editar item' })
  await edit.getByLabel('Valor').fill('200,00')
  await edit.getByRole('button', { name: 'Salvar item' }).click()
  await expect(page.getByRole('row').filter({ hasText: 'Vidro A' })).toContainText('R$ 200,00 / m²')

  await page.goto('/orcamentos')
  const cards = lineCards(page, 'Janela Padrão')
  await expect(cards.first().getByTestId('subtotal')).toContainText('R$ 257,00')

  await addModel(page, 'Janela Padrão')
  await expect(cards).toHaveCount(2)
  await fillMeasures(cards.nth(1), '1,00', '1,00')
  // R$ 200,00/m² × 1,00 m² + R$ 45,00 + R$ 32,00
  await expect(cards.nth(1).getByTestId('subtotal')).toContainText('R$ 277,00')
  await expect(cards.first().getByTestId('subtotal')).toContainText('R$ 257,00')
})

test('the add-product dialog goes back and cancels', async ({ page }) => {
  await page.goto('/orcamentos')
  const dialog = await openAddProduct(page)
  await dialog.getByRole('button', { name: 'Modelo fechado' }).click()
  await dialog.getByRole('button', { name: 'Voltar' }).click()
  await dialog.getByRole('button', { name: 'Personalizado' }).click()
  await dialog.getByRole('button', { name: 'Voltar' }).click()
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.locator('article')).toHaveCount(0)
})

const QUOTES_KEY = 'orcaflex.quotes'

/** A quote ready to save: Maria Souza (fictitious), 2 × Janela Padrão 1,00 × 1,20 m = R$ 586,00. */
async function seedValidQuote(page: Page) {
  await seedDraft(page, {
    customer: { name: 'Maria Souza', phone: '(11) 90000-0001', email: '' },
    lines: [{ ...padraoLine(), quantityText: '2', widthText: '1,00', lengthText: '1,20' }]
  })
}

async function storedQuotes(page: Page): Promise<unknown[]> {
  const raw = await page.evaluate(key => localStorage.getItem(key), QUOTES_KEY)
  return raw === null ? [] : JSON.parse(raw).data.quotes
}

async function storedDraft(page: Page) {
  const raw = await page.evaluate(key => localStorage.getItem(key), DRAFT_KEY)
  return raw === null ? null : JSON.parse(raw).data
}

async function expectCleared(page: Page) {
  await expect(page.locator('article')).toHaveCount(0)
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('')
  await expect(page.getByLabel('Telefone')).toHaveValue('')
}

test('saves a quote, numbers it and clears the simulation', async ({ page }) => {
  await seedValidQuote(page)
  await page.goto('/orcamentos')
  await expect(page.getByTestId('total')).toContainText('R$ 586,00')

  await page.getByRole('button', { name: 'Salvar orçamento' }).click()
  await expect(page.getByText('Orçamento 1 salvo.', { exact: true })).toBeVisible()
  await expectCleared(page)
  expect(await storedQuotes(page)).toHaveLength(1)
  expect(await storedDraft(page)).toEqual({ customer: { name: '', phone: '', email: '' }, lines: [] })

  await fillCustomer(page)
  await addModel(page, 'Janela Padrão')
  await fillMeasures(lineCards(page, 'Janela Padrão'), '1,00', '1,20')
  await page.getByRole('button', { name: 'Salvar orçamento' }).click()
  await expect(page.getByText('Orçamento 2 salvo.', { exact: true })).toBeVisible()
  expect(await storedQuotes(page)).toHaveLength(2)
})

test('an incomplete quote shows what is missing and saves nothing', async ({ page }) => {
  await page.goto('/orcamentos')
  await page.getByRole('button', { name: 'Salvar orçamento' }).click()
  await expect(page.getByText('Informe o nome do cliente.')).toBeVisible()
  await expect(page.getByText('Informe o telefone.')).toBeVisible()
  await expect(page.getByText('Adicione pelo menos um produto.')).toBeVisible()

  await addModel(page, 'Janela Padrão')
  await expect(page.getByText('Adicione pelo menos um produto.')).toBeHidden()
  await page.getByRole('button', { name: 'Salvar e enviar' }).click()
  await expect(lineCards(page, 'Janela Padrão').getByText('Informe a medida.')).toHaveCount(2)
  expect(await storedQuotes(page)).toEqual([])
})

test('Salvar e enviar opens WhatsApp with the quote', async ({ page, context }) => {
  let requested = ''
  await context.route('https://wa.me/**', (route) => {
    requested = route.request().url()
    return route.abort()
  })
  await seedValidQuote(page)
  await page.goto('/orcamentos')

  const popup = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Salvar e enviar' }).click()
  await popup
  await expect.poll(() => requested).toMatch(/^https:\/\/wa\.me\/5511900000001\?text=/)
  expect(decodeURIComponent(requested)).toContain('Olá, Maria Souza! Segue o seu orçamento nº 1')
  await expect(page.getByText('Orçamento 1 salvo.', { exact: true })).toBeVisible()
  await expectCleared(page)
  await expect(page.getByRole('link', { name: 'Abrir WhatsApp' })).toBeHidden()
})

test('a blocked popup offers a link to WhatsApp', async ({ page }) => {
  await page.addInitScript(() => {
    window.open = () => null
  })
  await seedValidQuote(page)
  await page.goto('/orcamentos')

  await page.getByRole('button', { name: 'Salvar e enviar' }).click()
  await expect(page.getByText('Orçamento 1 salvo.', { exact: true })).toBeVisible()
  const link = page.getByRole('link', { name: 'Abrir WhatsApp' })
  await expect(link).toHaveAttribute('href', /^https:\/\/wa\.me\/5511900000001\?text=/)
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer')

  await page.getByRole('status').filter({ hasText: 'bloqueou' }).getByRole('button').click()
  await expect(link).toBeHidden()
})

test('Limpar asks before clearing the simulation', async ({ page }) => {
  await seedValidQuote(page)
  await page.goto('/orcamentos')
  await expect(lineCards(page, 'Janela Padrão')).toHaveCount(1)

  await page.getByRole('button', { name: 'Limpar' }).click()
  const dialog = page.getByRole('dialog', { name: 'Limpar a simulação?' })
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Maria Souza')
  await expect(lineCards(page, 'Janela Padrão')).toHaveCount(1)

  await page.getByRole('button', { name: 'Limpar' }).click()
  await dialog.getByRole('button', { name: 'Limpar' }).click()
  await expect(dialog).toBeHidden()
  await expectCleared(page)
  expect(await storedDraft(page)).toEqual({ customer: { name: '', phone: '', email: '' }, lines: [] })
  expect(await storedQuotes(page)).toEqual([])

  // Nothing on screen: clears at once.
  await page.getByRole('button', { name: 'Limpar' }).click()
  await expect(dialog).toBeHidden()
})

test('a failed save shows the error and keeps the quote on screen', async ({ page }) => {
  await seedValidQuote(page)
  await page.goto('/orcamentos')
  await expect(lineCards(page, 'Janela Padrão')).toHaveCount(1)
  await page.evaluate((key) => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (name: string, value: string) {
      if (name === key) throw new DOMException('full', 'QuotaExceededError')
      return setItem.call(this, name, value)
    }
  }, QUOTES_KEY)

  await page.getByRole('button', { name: 'Salvar orçamento' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Não foi possível salvar neste navegador' })).toBeVisible()
  await expect(page.getByLabel('Nome', { exact: true })).toHaveValue('Maria Souza')
  await expect(lineCards(page, 'Janela Padrão')).toHaveCount(1)
  await expect(page.getByTestId('total')).toContainText('R$ 586,00')
})
