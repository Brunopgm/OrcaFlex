import { withMeasures } from '../../support/measures'
import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { VueWrapper } from '@vue/test-utils'
import QuoteEditor from '~/components/quotes/QuoteEditor.vue'
import AddProductDialog from '~/components/quotes/AddProductDialog.vue'
import { lineFromModel } from '#shared/quotes/snapshot'
import type { LineProduct, Quote, QuoteInput, QuoteLine } from '#shared/quotes/types'
import type { RecordRef } from '~/data/catalog-repository'
import type { QuoteResult } from '~/data/quote-repository'
import { CUSTOMER_MESSAGES, QUOTE_MESSAGES } from '#shared/quotes/validation'
import { MEASURE_MESSAGES } from '#shared/quotes/measures'
import { sampleCatalog } from '../../support/sample-catalog'

const catalog = sampleCatalog()
const model = (id: string) => catalog.models.find(entry => entry.id === id)!

/** Layout example, fictitious customer: 2 × Janela Padrão R$ 586,00 + 1 × Janela Versolik R$ 441,00. */
function storedQuote(): Quote {
  const padrao: QuoteLine = withMeasures({ ...lineFromModel(model('model-padrao'), catalog.items), id: 'line-1', quantity: 2 }, 100, 120)
  const versolik: QuoteLine = withMeasures({ ...lineFromModel(model('model-versolik'), catalog.items), id: 'line-2', quantity: 1 }, 120, 150)
  return {
    id: 'quote-3',
    number: 3,
    createdAt: '2026-12-12T13:00:00.000Z',
    customer: { name: 'Maria Souza', phone: '11900000001', email: 'maria@exemplo.com' },
    lines: [padrao, versolik],
    totalCents: 102700,
    revision: 4
  }
}

type Save = (input: QuoteInput, target?: RecordRef) => Promise<QuoteResult<Quote>>

function savedAs(quote: Quote): Save {
  return vi.fn<Save>(async input => ({ ok: true, value: { ...quote, ...input, revision: quote.revision + 1 } }))
}

async function mount(save: Save = savedAs(storedQuote()), quote = storedQuote()) {
  return mountSuspended(QuoteEditor, { props: { quote, save } })
}

const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button').find(candidate => candidate.text() === label || candidate.attributes('aria-label') === label)!

const productRows = (wrapper: VueWrapper) => wrapper.findAll('[data-testid="product-row"]').map(row => row.text())
const total = (wrapper: VueWrapper) => wrapper.get('[data-testid="edit-total"]').text()

describe('QuoteEditor', () => {
  it('shows the customer, the products with their subtotals and the total', async () => {
    const wrapper = await mount()
    expect((wrapper.get('input[name="customerName"]').element as HTMLInputElement).value).toBe('Maria Souza')
    expect((wrapper.get('input[name="customerPhone"]').element as HTMLInputElement).value).toBe('(11) 90000-0001')
    expect((wrapper.get('input[name="customerEmail"]').element as HTMLInputElement).value).toBe('maria@exemplo.com')
    expect(wrapper.find('input[name="quoteDate"]').exists()).toBe(false)

    const rows = productRows(wrapper)
    expect(rows[0]).toContain('2 × Janela Padrão')
    expect(rows[0]).toContain('1 × Vidro A 1,00 × 1,20 m')
    expect(rows[0]).toContain('R$ 586,00')
    expect(rows[1]).toContain('1 × Janela Versolik')
    expect(rows[1]).toContain('R$ 441,00')
    expect(total(wrapper)).toContain('R$ 1.027,00')
  })

  it('opens a quote held in reactive state (as the saved list holds it)', async () => {
    const wrapper = await mount(savedAs(storedQuote()), reactive(storedQuote()))
    expect(productRows(wrapper)).toHaveLength(2)
  })

  it('saves the changes on the same quote and revision', async () => {
    const save = savedAs(storedQuote())
    const wrapper = await mount(save)
    await wrapper.get('input[name="customerName"]').setValue('Maria S. Souza')
    await button(wrapper, 'Salvar alterações').trigger('click')
    await vi.waitFor(() => expect(wrapper.emitted('saved')).toHaveLength(1))

    const [input, target] = vi.mocked(save).mock.calls[0]!
    expect(target).toEqual({ id: 'quote-3', revision: 4 })
    expect(input.customer).toEqual({ name: 'Maria S. Souza', phone: '11900000001', email: 'maria@exemplo.com' })
    expect(input.lines).toEqual(storedQuote().lines)
  })

  it('edits a product only when Salvar produto is pressed, keeping its prices', async () => {
    const wrapper = await mount()
    await wrapper.get('button[aria-label="Editar Janela Padrão"]').trigger('click')
    expect(wrapper.emitted('update:view')!.at(-1)).toEqual(['product'])
    expect(wrapper.find('button[aria-label="Remover Janela Padrão"]').exists()).toBe(false)

    await wrapper.get('input[name="quantity"]').setValue('3')
    await button(wrapper, 'Cancelar').trigger('click')
    expect(productRows(wrapper)[0]).toContain('2 × Janela Padrão')

    await wrapper.get('button[aria-label="Editar Janela Padrão"]').trigger('click')
    await wrapper.get('input[name="quantity"]').setValue('3')
    await button(wrapper, 'Salvar produto').trigger('click')
    expect(wrapper.emitted('update:view')!.at(-1)).toEqual(['quote'])
    expect(productRows(wrapper)[0]).toContain('3 × Janela Padrão')
    expect(productRows(wrapper)[0]).toContain('R$ 879,00')
    expect(total(wrapper)).toContain('R$ 1.320,00')

    await wrapper.get('button[aria-label="Editar Janela Padrão"]').trigger('click')
    expect((wrapper.get('input[name="quantity"]').element as HTMLInputElement).value).toBe('3')
  })

  it('keeps the product view open while the product is invalid', async () => {
    const wrapper = await mount()
    await wrapper.get('button[aria-label="Editar Janela Padrão"]').trigger('click')
    await wrapper.get('input[name="width-0"]').setValue('')
    await button(wrapper, 'Salvar produto').trigger('click')
    expect(wrapper.text()).toContain(MEASURE_MESSAGES.required)
    expect(wrapper.find('[data-testid="product-row"]').exists()).toBe(false)
  })

  it('removes a product but always keeps one', async () => {
    const wrapper = await mount()
    await wrapper.get('button[aria-label="Remover Janela Versolik"]').trigger('click')
    expect(productRows(wrapper)).toHaveLength(1)
    expect(total(wrapper)).toContain('R$ 586,00')

    expect(wrapper.get('button[aria-label="Remover Janela Padrão"]').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('O orçamento precisa ter pelo menos um produto.')
  })

  it('adds a product at today\'s prices and asks for its measurements first', async () => {
    const wrapper = await mount()
    const product: LineProduct = lineFromModel(model('model-padrao'), catalog.items.map(item => ({ ...item, priceCents: item.priceCents * 3 })))

    wrapper.findComponent(AddProductDialog).vm.$emit('add', product)
    await nextTick()
    expect(wrapper.emitted('update:view')!.at(-1)).toEqual(['product'])

    await button(wrapper, 'Cancelar').trigger('click')
    expect(productRows(wrapper)).toHaveLength(2)

    wrapper.findComponent(AddProductDialog).vm.$emit('add', product)
    await nextTick()
    await wrapper.get('input[name="width-0"]').setValue('1,00')
    await wrapper.get('input[name="length-0"]').setValue('1,20')
    await button(wrapper, 'Salvar produto').trigger('click')
    expect(productRows(wrapper)).toHaveLength(3)
    expect(productRows(wrapper)[2]).toContain('R$ 879,00')
    expect(productRows(wrapper)[0]).toContain('R$ 586,00')
  })

  it('adds a product without measurements at once', async () => {
    const wrapper = await mount()
    const kit: LineProduct = { origin: { kind: 'custom' }, name: 'Kit avulso', items: [{ itemId: 'item-puxador', name: 'Puxador', pricingUnit: 'perUnit', priceCents: 1800, quantity: 1 }] }
    wrapper.findComponent(AddProductDialog).vm.$emit('add', kit)
    await nextTick()
    expect(productRows(wrapper)[2]).toContain('1 × Kit avulso')
    expect(total(wrapper)).toContain('R$ 1.045,00')
  })

  it('refuses an invalid customer without saving', async () => {
    const save = savedAs(storedQuote())
    const wrapper = await mount(save)
    await wrapper.get('input[name="customerPhone"]').setValue('9000')
    await button(wrapper, 'Salvar alterações').trigger('click')
    expect(wrapper.text()).toContain(CUSTOMER_MESSAGES.phoneInvalid)
    expect(save).not.toHaveBeenCalled()
  })

  it('keeps what was typed when the quote changed in another tab', async () => {
    const save = vi.fn<Save>(async () => ({ ok: false, reason: 'conflict' }))
    const wrapper = await mount(save)
    await wrapper.get('input[name="customerName"]').setValue('Maria S. Souza')
    await button(wrapper, 'Salvar alterações').trigger('click')
    await vi.waitFor(() => expect(wrapper.get('[role="alert"]').text()).toContain('Este orçamento foi alterado por outra pessoa ou em outra aba.'))
    expect(wrapper.emitted('saved')).toBeUndefined()
    expect((wrapper.get('input[name="customerName"]').element as HTMLInputElement).value).toBe('Maria S. Souza')
  })

  it.each([
    ['notFound', 'Este orçamento não foi encontrado no servidor'],
    ['saveFailed', 'Não foi possível salvar: sem conexão ou erro no servidor'],
    ['unauthenticated', 'Sua sessão expirou']
  ] as const)('shows %s and keeps the dialog with what was typed', async (reason, message) => {
    const save = vi.fn<Save>(async () => ({ ok: false, reason }))
    const wrapper = await mount(save)
    await wrapper.get('input[name="customerName"]').setValue('Maria S. Souza')
    await button(wrapper, 'Salvar alterações').trigger('click')
    await vi.waitFor(() => expect(wrapper.get('[role="alert"]').text()).toContain(message))
    expect(wrapper.emitted('saved')).toBeUndefined()
    expect((wrapper.get('input[name="customerName"]').element as HTMLInputElement).value).toBe('Maria S. Souza')
  })

  it('shows the field messages returned by storage', async () => {
    const save = vi.fn<Save>(async () => ({ ok: false, reason: 'invalid', errors: { phone: CUSTOMER_MESSAGES.phoneInvalid, lines: QUOTE_MESSAGES.invalidLines } }))
    const wrapper = await mount(save)
    await wrapper.get('input[name="customerName"]').setValue('Maria S. Souza')
    await button(wrapper, 'Salvar alterações').trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain(CUSTOMER_MESSAGES.phoneInvalid))
    expect(wrapper.text()).toContain('Corrija os campos destacados.')
    expect(wrapper.text()).toContain(QUOTE_MESSAGES.invalidLines)
  })

  it('shows the total over the limit and refuses to save it', async () => {
    const save = savedAs(storedQuote())
    const wrapper = await mount(save)
    for (const name of ['Janela Padrão', 'Janela Versolik']) {
      await wrapper.get(`button[aria-label="Editar ${name}"]`).trigger('click')
      // 55 × 100 m²: each line just under R$ 1.000.000,00, together over it.
      await wrapper.get('input[name="quantity"]').setValue('55')
      await wrapper.get('input[name="width-0"]').setValue('10,00')
      await wrapper.get('input[name="length-0"]').setValue('10,00')
      await button(wrapper, 'Salvar produto').trigger('click')
    }
    expect(productRows(wrapper)[0]).toContain('R$ 994.235,00')
    expect(wrapper.text()).toContain(QUOTE_MESSAGES.totalOverLimit)
    await button(wrapper, 'Salvar alterações').trigger('click')
    expect(save).not.toHaveBeenCalled()
  })

  it('closes without writing when nothing changed', async () => {
    const save = savedAs(storedQuote())
    const wrapper = await mount(save)
    await wrapper.get('input[name="customerName"]').setValue('Maria S. Souza')
    await wrapper.get('input[name="customerName"]').setValue('Maria Souza')
    await button(wrapper, 'Salvar alterações').trigger('click')
    expect(save).not.toHaveBeenCalled()
    expect(wrapper.emitted('unchanged')).toHaveLength(1)
    expect(wrapper.emitted('saved')).toBeUndefined()
  })

  it('cancels without saving', async () => {
    const save = savedAs(storedQuote())
    const wrapper = await mount(save)
    await button(wrapper, 'Cancelar').trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(save).not.toHaveBeenCalled()
  })

  it('disables saving while storage blocks it', async () => {
    const wrapper = await mountSuspended(QuoteEditor, { props: { quote: storedQuote(), save: savedAs(storedQuote()), savingDisabled: true } })
    expect(button(wrapper, 'Salvar alterações').attributes('disabled')).toBeDefined()
  })
})
