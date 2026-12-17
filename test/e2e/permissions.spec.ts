import { expect, test } from './helpers/test'
import { expectResponsive } from './helpers/responsive'
import { PEOPLE } from './helpers/auth'
import { seedQuotes } from './helpers/backend'
import type { Page } from '@playwright/test'
import { sampleCatalog } from '../support/sample-catalog'
import { lineFromModel } from '../../shared/quotes/snapshot'
import { priceLine, quoteTotal } from '../../shared/quotes/pricing'
import type { Quote } from '../../shared/quotes/types'
import { withMeasures } from '../support/measures'

// Employee permissions and the "Alterações" panel (docs/features/08-permissions-and-history.md).
// Fictitious people and customers only.

function quote(number: number, name: string, createdBy?: Quote['createdBy']): Quote {
  const catalog = sampleCatalog()
  const line = withMeasures({ ...lineFromModel(catalog.models[0]!, catalog.items), id: `line-${number}`, quantity: 1 }, 100, 120)
  const totalCents = quoteTotal([priceLine(line)!.subtotalCents]).totalCents
  const base: Quote = { id: `quote-${number}`, number, createdAt: '2026-12-16T10:00:00.000Z', customer: { name, phone: '11900000001' }, lines: [line], totalCents, revision: 1 }
  return createdBy ? { ...base, createdBy } : base
}

async function openHistoryTab(page: Page) {
  await page.goto('/orcamentos')
  await page.getByRole('tab', { name: 'Histórico' }).click()
  await expect(page.getByRole('table')).toBeVisible()
}

test.describe('an employee', () => {
  test.use({ person: 'employee' })

  test('reads the catalog but cannot change it', async ({ page }) => {
    await page.goto('/cadastros')
    await expect(page.getByRole('tab', { name: 'Itens (9)' })).toBeVisible()
    await expect(page.getByText('Somente administradores alteram os cadastros.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Novo item' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Editar / })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Excluir / })).toHaveCount(0)

    await page.getByRole('tab', { name: /^Modelos/ }).click()
    await expect(page.getByRole('button', { name: 'Novo modelo' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Ver alterações de / }).first()).toBeVisible()
    await expectResponsive(page)
  })

  test('edits only their own quotes and views the others read-only', async ({ page }) => {
    await seedQuotes([
      quote(1, 'Cliente Antigo'),
      quote(2, 'Cliente da Funcionária', { email: PEOPLE.employee.email, name: PEOPLE.employee.name }),
      quote(3, 'Cliente do Administrador', { email: PEOPLE.storeAdmin.email, name: PEOPLE.storeAdmin.name })
    ])
    await openHistoryTab(page)
    const rows = page.getByRole('table').locator('tbody tr')
    await expect(rows.filter({ hasText: 'Cliente da Funcionária' })).toContainText(PEOPLE.employee.name)
    await expect(rows.filter({ hasText: 'Cliente Antigo' })).toContainText('—')

    await expect(page.getByRole('button', { name: 'Editar orçamento 2' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Editar orçamento 1' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Editar orçamento 3' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Ver orçamento 3' }).click()
    const dialog = page.getByRole('dialog', { name: 'Orçamento 3' })
    await expect(dialog).toContainText('Cliente do Administrador')
    await expect(dialog).toContainText(`por ${PEOPLE.storeAdmin.name}`)
    await expect(dialog.getByRole('button', { name: 'Salvar alterações' })).toHaveCount(0)
    await expect(dialog.getByRole('textbox')).toHaveCount(0)
    await expectResponsive(page)
    await dialog.locator('button', { hasText: 'Fechar' }).click()
    await expect(dialog).toBeHidden()
  })
})

test.describe('the Alterações panel', () => {
  test('shows who changed an item, and what', async ({ page }) => {
    await page.goto('/cadastros')
    await page.getByRole('button', { name: 'Editar Puxador' }).click()
    const dialog = page.getByRole('dialog', { name: 'Editar item' })
    await dialog.getByLabel('Valor').fill('19,90')
    await dialog.getByRole('button', { name: 'Salvar item' }).click()
    await expect(dialog).toBeHidden()

    await page.getByRole('button', { name: 'Ver alterações de Puxador' }).click()
    const panel = page.getByRole('dialog', { name: 'Alterações · Puxador' })
    await expect(panel.getByTestId('history-entry')).toHaveCount(1)
    await expect(panel).toContainText(`${PEOPLE.storeAdmin.name} (administrador)`)
    await expect(panel).toContainText('Editou')
    await expect(panel).toContainText('Preço: R$ 18,00 → R$ 19,90')
    await expectResponsive(page)
  })

  test('shows a quote\'s edits without the customer\'s details', async ({ page }) => {
    await seedQuotes([quote(1, 'Cliente Teste', { email: PEOPLE.storeAdmin.email, name: PEOPLE.storeAdmin.name })])
    await openHistoryTab(page)
    await page.getByRole('button', { name: 'Editar orçamento 1' }).click()
    const dialog = page.getByRole('dialog', { name: 'Orçamento 1' })
    await dialog.getByLabel('Telefone').fill('(11) 90000-0009')
    await dialog.getByRole('button', { name: 'Salvar alterações' }).click()
    await expect(dialog).toBeHidden()

    await page.getByRole('button', { name: 'Ver alterações do orçamento 1' }).click()
    const panel = page.getByRole('dialog', { name: 'Alterações · Orçamento 1' })
    await expect(panel).toContainText('Telefone do cliente alterado')
    await expect(panel).not.toContainText('90000-0009')
  })
})
