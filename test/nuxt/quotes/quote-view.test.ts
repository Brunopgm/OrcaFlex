import { afterEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import QuoteView from '~/components/quotes/QuoteView.vue'
import EditQuoteDialog from '~/components/quotes/EditQuoteDialog.vue'
import type { Quote } from '#shared/quotes/types'
import { padraoLine } from '../../unit/quotes/fixtures'

// A quote opened read-only (ADR 0008). Fictitious customer only.
const quote: Quote = {
  id: 'q1',
  number: 7,
  createdAt: '2026-12-16T10:00:00.000Z',
  createdBy: { email: 'bia@example.com', name: 'Bia' },
  customer: { name: '<b>Maria</b>', phone: '11900000001', email: 'maria@example.com' },
  lines: [padraoLine()],
  totalCents: 58600,
  revision: 1
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('QuoteView', () => {
  it('shows the customer, products and total as text, with no inputs', async () => {
    const wrapper = await mountSuspended(QuoteView, { props: { quote } })
    expect(wrapper.text()).toContain('<b>Maria</b>')
    expect(wrapper.text()).toContain('(11) 90000-0001')
    expect(wrapper.text()).toContain('maria@example.com')
    expect(wrapper.get('[data-testid="product-row"]').text()).toContain(`2 × ${padraoLine().name}`)
    expect(wrapper.text()).toContain('R$ 586,00')
    expect(wrapper.find('input').exists()).toBe(false)
    expect(wrapper.find('b').exists()).toBe(false)
  })

  it('closes from its button', async () => {
    const wrapper = await mountSuspended(QuoteView, { props: { quote } })
    await wrapper.get('button').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })
})

describe('EditQuoteDialog read-only', () => {
  it('shows who created the quote and offers no save', async () => {
    await mountSuspended(EditQuoteDialog, { props: { quote, readonly: true } })
    const dialog = document.body.querySelector('[role="dialog"]')!
    expect(dialog.textContent).toContain('Orçamento 7')
    expect(dialog.textContent).toContain('por Bia')
    expect(dialog.textContent).not.toContain('Salvar alterações')
    expect(dialog.querySelector('input')).toBeNull()
  })
})
