import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ItemsTable from '~/components/catalog/ItemsTable.vue'
import ModelCard from '~/components/catalog/ModelCard.vue'
import { sampleCatalog } from '../../support/sample-catalog'

describe('ItemsTable', () => {
  it('lists items in order with unit and price', async () => {
    const { items } = sampleCatalog()
    const wrapper = await mountSuspended(ItemsTable, { props: { items } })

    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(9)
    expect(rows[0]!.text()).toContain('Vidro A')
    expect(rows[0]!.text()).toContain('Por m²')
    expect(rows[0]!.text()).toContain('R$ 180,00 / m²')
    expect(rows[3]!.text()).toContain('Por unidade')
    expect(rows[3]!.text()).toContain('R$ 45,00 / un')
  })

  it('renders names as text, never as HTML', async () => {
    const items = [{ id: 'x', name: '<b>Negrito</b>', pricingUnit: 'perUnit' as const, priceCents: 100, revision: 1 }]
    const wrapper = await mountSuspended(ItemsTable, { props: { items } })
    expect(wrapper.find('tbody b').exists()).toBe(false)
    expect(wrapper.text()).toContain('<b>Negrito</b>')
  })

  it('emits edit and delete with the item', async () => {
    const { items } = sampleCatalog()
    const wrapper = await mountSuspended(ItemsTable, { props: { items } })

    await wrapper.get('button[aria-label="Editar Vidro A"]').trigger('click')
    await wrapper.get('button[aria-label="Excluir Puxador"]').trigger('click')
    expect(wrapper.emitted('edit')?.[0]).toEqual([items[0]])
    expect(wrapper.emitted('delete')?.[0]).toEqual([items[8]])
  })
})

describe('ModelCard', () => {
  it('shows the name and item chips with quantities', async () => {
    const { items, models } = sampleCatalog()
    const wrapper = await mountSuspended(ModelCard, { props: { model: models[2]!, items } })

    expect(wrapper.text()).toContain('Janela Stanley')
    expect(wrapper.findAll('li').map(chip => chip.text())).toEqual(['1 × Vidro A', '1 × Trilho', '4 × Roldanas', '1 × Fechadura/trinco'])
    expect(wrapper.text()).not.toContain('Preço fechado')
  })

  it('shows the fixed price when set', async () => {
    const { items, models } = sampleCatalog()
    const wrapper = await mountSuspended(ModelCard, { props: { model: { ...models[0]!, fixedPriceCents: 150000 }, items } })
    expect(wrapper.text()).toContain('Preço fechado: R$ 1.500,00')
  })

  it('emits edit and delete', async () => {
    const { items, models } = sampleCatalog()
    const wrapper = await mountSuspended(ModelCard, { props: { model: models[0]!, items } })
    await wrapper.get('button[aria-label="Editar Janela Padrão"]').trigger('click')
    await wrapper.get('button[aria-label="Excluir Janela Padrão"]').trigger('click')
    expect(wrapper.emitted('edit')).toHaveLength(1)
    expect(wrapper.emitted('delete')).toHaveLength(1)
  })
})

describe('for employees (ADR 0008)', () => {
  it('ItemsTable shows only the history button', async () => {
    const { items } = sampleCatalog()
    const wrapper = await mountSuspended(ItemsTable, { props: { items, canEdit: false } })
    expect(wrapper.find('button[aria-label^="Editar"]').exists()).toBe(false)
    expect(wrapper.find('button[aria-label^="Excluir"]').exists()).toBe(false)
    await wrapper.get(`button[aria-label="Ver alterações de ${items[0]!.name}"]`).trigger('click')
    expect(wrapper.emitted('history')).toEqual([[items[0]]])
  })

  it('ModelCard shows only the history button', async () => {
    const { items, models } = sampleCatalog()
    const wrapper = await mountSuspended(ModelCard, { props: { model: models[0]!, items, canEdit: false } })
    expect(wrapper.find('button[aria-label^="Editar"]').exists()).toBe(false)
    expect(wrapper.find('button[aria-label^="Excluir"]').exists()).toBe(false)
    await wrapper.get(`button[aria-label="Ver alterações de ${models[0]!.name}"]`).trigger('click')
    expect(wrapper.emitted('history')).toHaveLength(1)
  })
})
