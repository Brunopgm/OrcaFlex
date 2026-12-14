import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { VueWrapper } from '@vue/test-utils'
import SavedQuotes from '~/components/quotes/SavedQuotes.vue'
import type { Quote } from '#shared/quotes/types'

/** Fictitious customers only. */
function quote(number: number, name: string, phone: string, totalCents: number): Quote {
  return { id: `quote-${number}`, number, createdAt: '2026-12-12T13:00:00.000Z', customer: { name, phone }, lines: [], totalCents, revision: 1 }
}

const quotes = [
  quote(1, 'Ana Pereira', '1130000001', 103700),
  quote(2, 'Carlos Lima', '11900000002', 144000),
  quote(3, 'Maria Souza', '11900000001', 102700)
]

const rows = (wrapper: VueWrapper) =>
  wrapper.findAll('tbody tr').map(row => row.findAll('td').slice(0, 3).map(cell => cell.text()))

describe('SavedQuotes', () => {
  it('lists the quotes newest first with number, customer and value', async () => {
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes } })
    expect(wrapper.findAll('th').map(cell => cell.text())).toEqual(['Nº', 'Cliente', 'Valor', 'Editar'])
    expect(rows(wrapper)).toEqual([
      ['3', 'Maria Souza', 'R$ 1.027,00'],
      ['2', 'Carlos Lima', 'R$ 1.440,00'],
      ['1', 'Ana Pereira', 'R$ 1.037,00']
    ])
  })

  it('emits the quote to edit from its pencil', async () => {
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes } })
    await wrapper.get('button[aria-label="Editar orçamento 2"]').trigger('click')
    expect(wrapper.emitted('edit')).toEqual([[quotes[1]]])
  })

  it('filters by name and by phone', async () => {
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes } })
    const input = wrapper.get('input[name="quoteFilter"]')

    await input.setValue('maria')
    expect(rows(wrapper)).toEqual([['3', 'Maria Souza', 'R$ 1.027,00']])

    await input.setValue('90000-0002')
    expect(rows(wrapper)).toEqual([['2', 'Carlos Lima', 'R$ 1.440,00']])

    await input.setValue('')
    expect(rows(wrapper)).toHaveLength(3)
  })

  it('says when nothing matches the filter', async () => {
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes } })
    await wrapper.get('input[name="quoteFilter"]').setValue('Pedro')
    expect(wrapper.find('table').exists()).toBe(false)
    expect(wrapper.get('[role="status"]').text()).toBe('Nenhum orçamento encontrado com este nome ou telefone.')
  })

  it('says when there is no saved quote yet', async () => {
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes: [] } })
    expect(wrapper.text()).toContain('Nenhum orçamento salvo ainda.')
    expect(wrapper.find('input[name="quoteFilter"]').exists()).toBe(false)
  })

  it('shows a name with markup as text', async () => {
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes: [quote(1, '<b>Ana</b>', '1130000001', 100)] } })
    expect(wrapper.find('tbody b').exists()).toBe(false)
    expect(wrapper.get('tbody td:nth-child(2)').text()).toBe('<b>Ana</b>')
  })
})
