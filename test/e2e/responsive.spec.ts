import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { sampleCatalog } from '../../shared/catalog/sample'
import { lineFromCustom, lineFromModel, newDraftLine } from '../../shared/quotes/snapshot'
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

const DRAFT_KEY = 'orcaflex.draft'
/** 80 characters, no spaces: must wrap instead of widening the page. */
const LONG_NAME = 'Janela'.padEnd(80, 'X')

/** Lines for every card variant. Fictitious customer only. */
function draftWithLines() {
  const catalog = sampleCatalog()
  const padrao = catalog.models.find(model => model.id === 'model-padrao')!
  const modelLine = { ...newDraftLine(lineFromModel(padrao, catalog.items), 'line-model'), quantityText: '2', widthText: '1,00', lengthText: '1,20' }
  const perUnitLine = newDraftLine(lineFromCustom('Kit de roldanas', [{ itemId: 'item-roldanas', quantity: 4 }, { itemId: 'item-puxador', quantity: 1 }], catalog.items), 'line-per-unit')
  const customLine = {
    ...newDraftLine(lineFromCustom(LONG_NAME, [{ itemId: 'item-vidro-b', quantity: 1 }, { itemId: 'item-puxador', quantity: 2 }], catalog.items), 'line-custom'),
    widthText: '0,80',
    lengthText: '1,10'
  }
  const invalidLine = { ...newDraftLine(lineFromModel(padrao, catalog.items), 'line-invalid'), quantityText: '0', widthText: 'abc', lengthText: '20' }
  return { customer: { name: 'Maria Souza', phone: '(11) 90000-0001', email: '' }, lines: [modelLine, perUnitLine, customLine, invalidLine] }
}

/** Stores the given values before the page loads, once per tab. */
async function seed(page: Page, values: Record<string, string>) {
  await page.addInitScript((entries) => {
    if (!sessionStorage.getItem('seeded')) {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
      sessionStorage.setItem('seeded', '1')
    }
  }, values)
}

async function seedLines(page: Page) {
  await seed(page, { [DRAFT_KEY]: JSON.stringify({ version: 1, data: draftWithLines() }) })
}

test('Simulação, empty', async ({ page }) => {
  await page.goto('/orcamentos')
  await expect(page.getByText('Nenhum produto adicionado.')).toBeVisible()
  await expectResponsive(page)
})

test('summary buttons: stacked with Salvar orçamento first, one row when there is room', async ({ page }, testInfo) => {
  await page.goto('/orcamentos')
  const box = async (name: string) => (await page.getByRole('button', { name, exact: true }).boundingBox())!
  const save = await box('Salvar orçamento')
  const send = await box('Salvar e enviar')
  const clear = await box('Limpar')
  if (testInfo.project.name === 'desktop') {
    expect(Math.round(save.y)).toBe(Math.round(clear.y))
    expect(Math.round(send.y)).toBe(Math.round(clear.y))
    expect(clear.x).toBeLessThan(send.x)
    expect(send.x).toBeLessThan(save.x)
  } else {
    expect(save.y).toBeLessThan(send.y)
    expect(send.y).toBeLessThan(clear.y)
  }
})

test('Simulação with lines and errors', async ({ page }) => {
  await seedLines(page)
  await page.goto('/orcamentos')
  await expect(page.getByRole('article')).toHaveCount(4)
  await page.getByRole('button', { name: 'Salvar orçamento' }).click()
  await expect(page.getByText('A quantidade deve ser um número inteiro de 1 a 999.')).toBeVisible()
  await expect(page.getByText('Informe em metros, com até 2 casas decimais (ex.: 1,20).')).toBeVisible()
  await expectResponsive(page)
})

test('Adicionar produto dialog', async ({ page }) => {
  await page.goto('/orcamentos')
  await page.getByRole('button', { name: 'Adicionar produto' }).click()
  const dialog = page.getByRole('dialog', { name: 'Adicionar produto' })
  await expect(dialog.getByText('Modelo fechado')).toBeVisible()
  await expectResponsive(page)

  await dialog.getByText('Modelo fechado').click()
  await expect(dialog.getByRole('button', { name: 'Adicionar Janela Padrão' })).toBeVisible()
  await expectResponsive(page)

  await dialog.getByRole('button', { name: 'Voltar' }).click()
  await dialog.getByText('Personalizado').click()
  await dialog.getByLabel('Nome do produto').fill(LONG_NAME)
  await dialog.getByRole('button', { name: 'Adicionar item' }).click()
  await dialog.getByTestId('item-select').click()
  await page.getByRole('option', { name: /Vidro B/ }).click()
  await dialog.getByRole('button', { name: 'Confirmar item' }).click()
  await expect(dialog.getByTestId('product-item')).toHaveCount(1)
  await expectResponsive(page)

  await dialog.getByRole('button', { name: 'Adicionar item' }).click()
  await dialog.getByTestId('item-select').click()
  await expect(page.getByPlaceholder('Filtrar por nome')).toBeVisible()
  await expectResponsive(page)
})

test('Limpar confirmation', async ({ page }) => {
  await seedLines(page)
  await page.goto('/orcamentos')
  await page.getByRole('button', { name: 'Limpar' }).click()
  await expect(page.getByRole('dialog', { name: 'Limpar a simulação?' })).toBeVisible()
  await expectResponsive(page)
})

/** Makes every write to `key` fail as if the browser storage were full. */
function failWritesTo(key: string) {
  const setItem = Storage.prototype.setItem
  Storage.prototype.setItem = function (name: string, value: string) {
    if (name === key) throw new DOMException('full', 'QuotaExceededError')
    return setItem.call(this, name, value)
  }
}

test('quote and draft storage banners, reset', async ({ page }) => {
  await seed(page, { 'orcaflex.quotes': '{broken', [DRAFT_KEY]: '{broken' })
  await page.goto('/orcamentos')
  await expect(page.getByRole('alert').filter({ hasText: 'Os orçamentos salvos neste navegador não puderam ser lidos.' })).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: 'O orçamento em andamento guardado neste navegador não pôde ser lido.' })).toBeVisible()
  await expectResponsive(page)
})

test('quote and draft storage banners, saving disabled', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('orcaflex.quotes', '{broken')
    localStorage.setItem('orcaflex.draft', '{broken')
  })
  await page.addInitScript(failWritesTo, 'orcaflex.quotes.backup')
  await page.addInitScript(failWritesTo, 'orcaflex.draft.backup')
  await page.goto('/orcamentos')
  await expect(page.getByRole('alert').filter({ hasText: 'Não é possível salvar orçamentos neste navegador no momento.' })).toBeVisible()
  await expect(page.getByRole('alert').filter({ hasText: 'Não é possível guardar o orçamento em andamento neste navegador no momento.' })).toBeVisible()
  await expectResponsive(page)
})

test('blocked WhatsApp popup fallback', async ({ page }) => {
  await page.addInitScript(() => {
    window.open = () => null
  })
  await seedLines(page)
  await page.goto('/orcamentos')
  // Only the valid lines remain, so the quote can be saved.
  for (const name of ['Remover Janela Padrão', `Remover ${LONG_NAME}`, 'Remover Kit de roldanas']) {
    await page.getByRole('button', { name }).last().click()
  }
  await expect(page.getByRole('article')).toHaveCount(1)
  await page.getByRole('button', { name: 'Salvar e enviar' }).click()
  await expect(page.getByRole('link', { name: 'Abrir WhatsApp' })).toBeVisible()
  await expectResponsive(page)
})
