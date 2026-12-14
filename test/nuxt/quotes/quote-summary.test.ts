import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import QuoteSummary from '~/components/quotes/QuoteSummary.vue'
import { QUOTE_MESSAGES } from '#shared/quotes/validation'

describe('QuoteSummary', () => {
  it('lists each line and the total', async () => {
    const wrapper = await mountSuspended(QuoteSummary, {
      props: {
        rows: [
          { id: 'a', label: '2 × Janela Padrão', subtotalCents: 58600 },
          { id: 'b', label: '1 × Janela Versolik', subtotalCents: 44100 }
        ],
        totalCents: 102700
      }
    })
    const text = wrapper.text()
    expect(text).toContain('Resumo')
    expect(text).toContain('2 × Janela Padrão')
    expect(text).toContain('R$ 586,00')
    expect(wrapper.get('[data-testid="total"]').text()).toContain('R$ 1.027,00')
    expect(text).not.toContain('só os produtos')
  })

  it('shows "—" for invalid lines and says the total counts only valid ones', async () => {
    const wrapper = await mountSuspended(QuoteSummary, {
      props: { rows: [{ id: 'a', label: '1 × Janela Padrão', subtotalCents: null }, { id: 'b', label: '1 × Kit', subtotalCents: 11200 }], totalCents: 11200 }
    })
    expect(wrapper.text()).toContain('—')
    expect(wrapper.text()).toContain('O total considera só os produtos com quantidade e medidas válidas.')
  })

  it('says when there are no products and shows a quote error', async () => {
    const empty = await mountSuspended(QuoteSummary, { props: { rows: [], totalCents: 0 } })
    expect(empty.text()).toContain('Nenhum produto adicionado.')
    const over = await mountSuspended(QuoteSummary, { props: { rows: [], totalCents: 0, error: QUOTE_MESSAGES.totalOverLimit } })
    expect(over.get('[role="alert"]').text()).toContain(QUOTE_MESSAGES.totalOverLimit)
  })

  it('renders actions from the slot', async () => {
    const wrapper = await mountSuspended(QuoteSummary, { props: { rows: [], totalCents: 0 }, slots: { default: () => 'ações' } })
    expect(wrapper.text()).toContain('ações')
  })
})
