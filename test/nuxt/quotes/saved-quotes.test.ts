import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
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
  wrapper.findAll('tbody tr').map(row => [0, 1, 3].map(index => row.findAll('td')[index]!.text()))

describe('SavedQuotes', () => {
  it('lists the quotes newest first with number, customer and value', async () => {
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes } })
    expect(wrapper.findAll('th').map(cell => cell.text())).toEqual(['Nº', 'Cliente', 'Criado por', 'Valor', 'Ações'])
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

  it('shows who created each quote, and a dash for quotes saved before creators were recorded', async () => {
    const own = { ...quotes[0]!, createdBy: { email: 'bia@example.com', name: '<i>Bia</i>' } }
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes: [own, quotes[1]!] } })
    const creators = wrapper.findAll('tbody tr').map(row => row.findAll('td')[2]!.text())
    expect(creators).toEqual(['—', '<i>Bia</i>'])
    expect(wrapper.find('tbody i').exists()).toBe(false)
  })

  it('offers "Ver" instead of "Editar" for quotes the person may not edit (ADR 0008)', async () => {
    const canEdit = (q: Quote) => q.number !== 2
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes, canEdit } })
    expect(wrapper.find('button[aria-label="Editar orçamento 2"]').exists()).toBe(false)
    await wrapper.get('button[aria-label="Ver orçamento 2"]').trigger('click')
    expect(wrapper.emitted('view')).toEqual([[quotes[1]]])
    expect(wrapper.find('button[aria-label="Editar orçamento 1"]').exists()).toBe(true)
    expect(wrapper.find('button[aria-label="Ver orçamento 1"]').exists()).toBe(false)
  })

  it('emits the quote whose history to show', async () => {
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes } })
    await wrapper.get('button[aria-label="Ver alterações do orçamento 3"]').trigger('click')
    expect(wrapper.emitted('history')).toEqual([[quotes[2]]])
  })

  it('shows a name with markup as text', async () => {
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes: [quote(1, '<b>Ana</b>', '1130000001', 100)] } })
    expect(wrapper.find('tbody b').exists()).toBe(false)
    expect(wrapper.get('tbody td:nth-child(2)').text()).toBe('<b>Ana</b>')
  })

  it('offers the PDF beside the other actions on wider screens', async () => {
    const download = vi.spyOn(useNuxtApp().$storeProfileRepository, 'load').mockResolvedValue({ status: 'loadFailed', view: null })
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes } })
    await wrapper.get('button[aria-label="Baixar PDF do orçamento 2"]').trigger('click')
    await flushPromises()
    // The PDF needs the store data: its failure is explained above the list.
    expect(wrapper.text()).toContain('Não foi possível carregar os dados da loja para o PDF.')
    download.mockRestore()
  })

  it('puts every action in the "…" menu on narrow screens', async () => {
    const wrapper = await mountSuspended(SavedQuotes, { props: { quotes, canEdit: (q: Quote) => q.number !== 1 } as never }, )
    const items = async (number: number) => {
      await wrapper.get(`button[aria-label="Ações do orçamento ${number}"]`).trigger('click')
      await flushPromises()
      const found = [...document.body.querySelectorAll('[role="menuitem"]')].map(item => item.textContent?.trim())
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await flushPromises()
      return found
    }
    expect(await items(2)).toEqual(['Editar orçamento', 'Baixar PDF', 'Ver alterações'])
    wrapper.unmount()
  })
})
