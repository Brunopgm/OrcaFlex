import type { Browser, Page } from '@playwright/test'
import { expect, test } from './helpers/test'
import { expectResponsive } from './helpers/responsive'
import { authState, PEOPLE, signInWithEmulatorGoogle, type Person } from './helpers/auth'
import { seedQuotes, seedStore, storedStores, TEST_STORE } from './helpers/backend'
import { sampleCatalog } from '../support/sample-catalog'
import { lineFromModel } from '../../shared/quotes/snapshot'
import { priceLine, quoteTotal } from '../../shared/quotes/pricing'
import type { Quote } from '../../shared/quotes/types'

// Stores, sign-up approval and roles (docs/features/07-stores-and-roles.md, ADR 0007), through the
// screens, with the Auth and Firestore emulators. Fictitious people and customers only.

/** Below 768 px the navigation lives in the ☰ menu. */
async function openNavigation(page: Page) {
  if ((page.viewportSize()?.width ?? 0) < 768) await page.getByRole('button', { name: 'Abrir menu' }).click()
}

const navigation = (page: Page) => page.getByRole('navigation', { name: 'Navegação principal' }).last()

/** A second person in their own browser, alongside the test's page. */
async function pageAs(browser: Browser, person: Person | null): Promise<Page> {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    storageState: person ? authState(person) : { cookies: [], origins: [] }
  })
  return context.newPage()
}

function quote(number: number, name: string): Quote {
  const catalog = sampleCatalog()
  const line = { ...lineFromModel(catalog.models[0]!, catalog.items), id: `line-${number}`, quantity: 1, widthCm: 100, lengthCm: 120 }
  const totalCents = quoteTotal([priceLine(line)!.subtotalCents]).totalCents
  return { id: `quote-${number}`, number, createdAt: '2026-12-16T10:00:00.000Z', customer: { name, phone: '11900000001' }, lines: [line], totalCents, revision: 1 }
}

async function openSavedQuotes(page: Page) {
  await page.goto('/orcamentos')
  await page.getByRole('tab', { name: 'Orçamentos salvos' }).click()
}

test.describe('a new store', () => {
  test.use({ person: 'outsider' })

  test('is requested, approved by the platform admin, and gets its own team', async ({ page, browser }) => {
    await page.goto('/orcamentos')
    await expect(page).toHaveURL(/\/cadastro-loja$/)
    await expectResponsive(page)
    await page.getByLabel('Nome da loja').fill('Vidraçaria Nova')
    await page.getByRole('button', { name: 'Enviar solicitação' }).click()
    await expect(page).toHaveURL(/\/acesso$/)
    await expect(page.getByRole('heading', { name: 'Solicitação enviada' })).toBeVisible()
    await expectResponsive(page)

    const platform = await pageAs(browser, 'platformAdmin')
    await platform.goto('/lojas')
    await platform.getByRole('button', { name: 'Aprovar Vidraçaria Nova' }).click()
    await platform.getByRole('dialog').getByRole('button', { name: 'Aprovar' }).click()
    await expect(platform.getByRole('heading', { name: 'Lojas (2)' })).toBeVisible()
    await expect(platform.getByRole('heading', { name: 'Solicitações pendentes (0)' })).toBeVisible()

    // The requester is now the new store's admin, with an empty store.
    await page.goto('/orcamentos')
    await expect(page).toHaveURL(/\/orcamentos$/)
    await openNavigation(page)
    await expect(navigation(page)).toContainText('Vidraçaria Nova')
    await navigation(page).getByRole('link', { name: 'Equipe' }).click()
    await expect(page).toHaveURL(/\/equipe$/)

    await page.getByRole('button', { name: 'Adicionar pessoa' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('E-mail da conta Google').fill('nova.funcionaria@example.com')
    await dialog.getByText('Funcionário', { exact: true }).click()
    await expectResponsive(page)
    await dialog.getByRole('button', { name: 'Adicionar', exact: true }).click()
    await expect(page.getByRole('table')).toContainText('nova.funcionaria@example.com')

    // The new employee signs in and lands in that store, without Equipe.
    const employee = await pageAs(browser, null)
    await employee.goto('/login')
    await signInWithEmulatorGoogle(employee, { name: 'Nova Funcionária', email: 'nova.funcionaria@example.com' })
    await expect(employee).toHaveURL(/\/orcamentos$/)
    await openNavigation(employee)
    await expect(navigation(employee)).toContainText('Vidraçaria Nova')
    await expect(navigation(employee).getByRole('link', { name: 'Equipe' })).toHaveCount(0)
  })

  test('a rejected request can be sent again', async ({ page, browser }) => {
    await page.goto('/cadastro-loja')
    await page.getByLabel('Nome da loja').fill('Loja Recusada')
    await page.getByRole('button', { name: 'Enviar solicitação' }).click()
    await expect(page.getByRole('heading', { name: 'Solicitação enviada' })).toBeVisible()

    const platform = await pageAs(browser, 'platformAdmin')
    await platform.goto('/lojas')
    await platform.getByRole('button', { name: 'Recusar Loja Recusada' }).click()
    await platform.getByRole('dialog').getByRole('button', { name: 'Recusar' }).click()
    await expect(platform.getByRole('heading', { name: 'Solicitações pendentes (0)' })).toBeVisible()

    await page.reload()
    await expect(page.getByRole('heading', { name: 'Solicitação recusada' })).toBeVisible()
    await page.getByRole('link', { name: 'Enviar nova solicitação' }).click()
    await expect(page).toHaveURL(/\/cadastro-loja$/)
  })
})

test.describe('separate stores', () => {
  test('each store sees only its own quotes', async ({ page }) => {
    await seedQuotes([quote(1, 'Cliente da Loja Teste')])
    await seedStore({ id: 'loja-vizinha', name: 'Loja Vizinha' }, [{ email: 'vizinho@example.com', role: 'admin' }])
    await seedQuotes([quote(1, 'Cliente da Loja Vizinha')], 'loja-vizinha')

    await openSavedQuotes(page)
    await expect(page.getByRole('table')).toContainText('Cliente da Loja Teste')
    await expect(page.getByRole('table')).not.toContainText('Cliente da Loja Vizinha')
  })
})

test.describe('an employee', () => {
  test.use({ person: 'employee' })

  test('uses the store but not Equipe', async ({ page }) => {
    await seedQuotes([quote(1, 'Cliente da Loja Teste')])
    await openSavedQuotes(page)
    await expect(page.getByRole('table')).toContainText('Cliente da Loja Teste')
    await openNavigation(page)
    await expect(navigation(page)).toContainText(TEST_STORE.name)
    await expect(navigation(page).getByRole('link', { name: 'Equipe' })).toHaveCount(0)

    await page.goto('/equipe')
    await expect(page).toHaveURL(/\/orcamentos$/)
    await page.goto('/lojas')
    await expect(page).toHaveURL(/\/orcamentos$/)
  })

  test('loses access when the platform admin suspends the store', async ({ page, browser }) => {
    await page.goto('/orcamentos')
    const platform = await pageAs(browser, 'platformAdmin')
    await platform.goto('/lojas')
    await platform.getByRole('button', { name: `Suspender ${TEST_STORE.name}` }).click()
    await platform.getByRole('dialog').getByRole('button', { name: 'Suspender' }).click()
    await expect.poll(storedStores).toEqual({ [TEST_STORE.id]: 'suspended' })

    await page.goto('/orcamentos')
    await expect(page).toHaveURL(/\/acesso$/)
    await expect(page.getByRole('heading', { name: 'Loja suspensa' })).toBeVisible()
    await expectResponsive(page)
  })
})

test.describe('the platform admin', () => {
  test.use({ person: 'platformAdmin' })

  test('sees only Lojas, never a store\'s quotes', async ({ page }) => {
    await seedQuotes([quote(1, 'Cliente da Loja Teste')])
    await page.goto('/orcamentos')
    await expect(page).toHaveURL(/\/lojas$/)
    await expect(page.getByRole('heading', { name: 'Lojas', level: 1 })).toBeVisible()
    await expect(page.getByRole('main')).toContainText(PEOPLE.storeAdmin.email)
    await expect(page.getByRole('main')).not.toContainText('Cliente da Loja Teste')
    await expectResponsive(page)
    await openNavigation(page)
    await expect(navigation(page).getByRole('link')).toHaveText(['Lojas'])
  })
})

test.describe('the store admin', () => {
  test('manages the team, but never leaves the store without an admin', async ({ page }) => {
    await page.goto('/equipe')
    await expect(page.getByRole('table')).toContainText(PEOPLE.employee.email)
    await expectResponsive(page)

    await page.getByRole('button', { name: `Tornar funcionário: ${PEOPLE.storeAdmin.email}` }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Tornar funcionário' }).click()
    await expect(page.getByRole('dialog')).toContainText('A loja precisa de pelo menos um administrador.')
    await page.getByRole('dialog').getByRole('button', { name: 'Fechar' }).click()

    await page.getByRole('button', { name: `Remover ${PEOPLE.employee.email}` }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Remover' }).click()
    await expect(page.getByRole('table')).not.toContainText(PEOPLE.employee.email)
  })
})
