import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ModelPicker from '~/components/quotes/ModelPicker.vue'
import { sampleCatalog } from '../../support/sample-catalog'
import type { LineProduct } from '#shared/quotes/types'

const catalog = sampleCatalog()

describe('ModelPicker', () => {
  it('lists the catalog models with a summary of their items', async () => {
    const wrapper = await mountSuspended(ModelPicker, { props: { catalog } })
    const rows = wrapper.findAll('[data-testid="model-option"]')
    expect(rows).toHaveLength(catalog.models.length)
    expect(rows[0]!.text()).toContain('Janela Padrão')
    expect(rows[0]!.text()).toContain('1 × Vidro A · 1 × Kit de instalação padrão · 1 × Fechadura/trinco')
    expect(wrapper.text()).toContain('4 × Roldanas')
  })

  it('emits a frozen product for the chosen model, every time it is chosen', async () => {
    const wrapper = await mountSuspended(ModelPicker, { props: { catalog } })
    const button = wrapper.get('button[aria-label="Adicionar Janela Padrão"]')
    await button.trigger('click')
    await button.trigger('click')

    const emitted = wrapper.emitted('add')!
    expect(emitted).toHaveLength(2)
    const product = emitted[0]![0] as LineProduct
    expect(product).toEqual({
      origin: { kind: 'model', modelId: 'model-padrao' },
      name: 'Janela Padrão',
      items: [
        { itemId: 'item-vidro-a', name: 'Vidro A', pricingUnit: 'perSquareMeter', priceCents: 18000, quantity: 1 },
        { itemId: 'item-kit-padrao', name: 'Kit de instalação padrão', pricingUnit: 'perUnit', priceCents: 4500, quantity: 1 },
        { itemId: 'item-fechadura', name: 'Fechadura/trinco', pricingUnit: 'perUnit', priceCents: 3200, quantity: 1 }
      ]
    })
  })

  it('goes back', async () => {
    const wrapper = await mountSuspended(ModelPicker, { props: { catalog } })
    await wrapper.findAll('button').find(button => button.text() === 'Voltar')!.trigger('click')
    expect(wrapper.emitted('back')).toHaveLength(1)
  })

  it('points to Cadastros when there are no models', async () => {
    const wrapper = await mountSuspended(ModelPicker, { props: { catalog: { items: catalog.items, models: [] } } })
    expect(wrapper.text()).toContain('Nenhum modelo cadastrado.')
    expect(wrapper.find('a[href="/cadastros"]').exists()).toBe(true)
  })
})
