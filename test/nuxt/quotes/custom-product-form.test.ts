import { afterEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import CustomProductForm from '~/components/quotes/CustomProductForm.vue'
import { MESSAGES } from '#shared/catalog/validation'
import { sampleCatalog } from '../../support/sample-catalog'
import { QUANTITY_MESSAGES } from '#shared/quotes/measures'
import type { LineProduct } from '#shared/quotes/types'
import { QUOTE_MESSAGES } from '#shared/quotes/validation'

const catalog = sampleCatalog()

type Wrapper = Awaited<ReturnType<typeof mountForm>>

async function mountForm() {
  return mountSuspended(CustomProductForm, { props: { catalog }, attachTo: document.body })
}

const buttonNamed = (wrapper: Wrapper, label: string) => wrapper.findAll('button').find(button => button.text() === label)

/** The picker's options are rendered outside the component (in a portal). */
const optionTexts = () => [...document.querySelectorAll('[role="option"]')].map(option => option.textContent?.trim() ?? '')

async function openPicker(wrapper: Wrapper) {
  await buttonNamed(wrapper, 'Adicionar item')!.trigger('click')
  await wrapper.get('[data-testid="item-select"]').trigger('click')
  await flushPromises()
}

async function pickItem(wrapper: Wrapper, name: string) {
  await openPicker(wrapper)
  const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(element => element.textContent?.includes(name))
  option!.click()
  await flushPromises()
  await buttonNamed(wrapper, 'Confirmar item')!.trigger('click')
  await flushPromises()
}

async function submit(wrapper: Wrapper) {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('CustomProductForm', () => {
  it('starts empty with a zero price', async () => {
    const wrapper = await mountForm()
    expect(wrapper.get('input[name="name"]').attributes('placeholder')).toBe('Ex.: Janela sob medida')
    expect(wrapper.text()).toContain('Nenhum item adicionado ainda.')
    expect(wrapper.get('[data-testid="unit-price-preview"]').text()).toContain('R$ 0,00')
  })

  it('requires a name and at least one item', async () => {
    const wrapper = await mountForm()
    await submit(wrapper)
    expect(wrapper.text()).toContain(QUOTE_MESSAGES.productNameRequired)
    expect(wrapper.text()).toContain(MESSAGES.modelItemsRequired)
    expect(wrapper.emitted('add')).toBeUndefined()
  })

  it('lists items with their prices, filters ignoring accents and cancels', async () => {
    const wrapper = await mountForm()
    await openPicker(wrapper)
    expect(optionTexts()).toContain('Vidro BR$ 240,00 / m²')
    expect(optionTexts()).toContain('PuxadorR$ 18,00 / un')

    const search = document.querySelector<HTMLInputElement>('input[placeholder="Filtrar por nome"]')!
    search.value = 'instalacao'
    search.dispatchEvent(new Event('input'))
    await flushPromises()
    expect(optionTexts()).toEqual(['Kit de instalação padrãoR$ 45,00 / un', 'Kit de instalação VersolikR$ 85,00 / un'])

    await buttonNamed(wrapper, 'Cancelar item')!.trigger('click')
    expect(buttonNamed(wrapper, 'Confirmar item')).toBeUndefined()
    expect(wrapper.text()).toContain('Nenhum item adicionado ainda.')
  })

  it('gives every item a quantity and hides items already added', async () => {
    const wrapper = await mountForm()
    await pickItem(wrapper, 'Vidro B')
    await pickItem(wrapper, 'Puxador')

    const rows = wrapper.findAll('[data-testid="product-item"]')
    expect(rows.map(row => row.get('[data-testid="product-item-name"]').text())).toEqual(['Vidro B', 'Puxador'])
    expect((rows[0]!.get('input[name="quantity-item-vidro-b"]').element as HTMLInputElement).value).toBe('1')
    expect((rows[1]!.get('input[name="quantity-item-puxador"]').element as HTMLInputElement).value).toBe('1')

    await openPicker(wrapper)
    expect(optionTexts().some(text => text.startsWith('Vidro B') || text.startsWith('Puxador'))).toBe(false)
    expect(optionTexts().some(text => text.startsWith('Vidro A'))).toBe(true)
  })

  it('previews the per-unit price and notes the per-m² part', async () => {
    const wrapper = await mountForm()
    await pickItem(wrapper, 'Puxador')
    await wrapper.get('input[name="quantity-item-puxador"]').setValue('2')
    expect(wrapper.get('[data-testid="unit-price-preview"]').text()).toContain('R$ 36,00')
    expect(wrapper.text()).not.toContain('medidas')

    await pickItem(wrapper, 'Vidro B')
    const preview = wrapper.get('[data-testid="unit-price-preview"]').text()
    expect(preview).toContain('R$ 36,00 + Vidro B por m²')
    expect(wrapper.text()).toContain('Os itens por m² e por metro entram no preço quando você preencher as medidas no produto.')
  })

  it('refuses a quantity of 0 or 1000', async () => {
    const wrapper = await mountForm()
    await wrapper.get('input[name="name"]').setValue('Kit puxadores')
    await pickItem(wrapper, 'Puxador')

    for (const value of ['0', '1000']) {
      await wrapper.get('input[name="quantity-item-puxador"]').setValue(value)
      await submit(wrapper)
      expect(wrapper.text()).toContain(QUANTITY_MESSAGES.invalid)
      expect(wrapper.emitted('add')).toBeUndefined()
    }
  })

  it('removes an item', async () => {
    const wrapper = await mountForm()
    await pickItem(wrapper, 'Puxador')
    await wrapper.get('button[aria-label="Remover Puxador"]').trigger('click')
    expect(wrapper.text()).toContain('Nenhum item adicionado ainda.')
  })

  it('emits the frozen custom product', async () => {
    const wrapper = await mountForm()
    await wrapper.get('input[name="name"]').setValue('  Janela sob medida ')
    await pickItem(wrapper, 'Vidro B')
    await pickItem(wrapper, 'Puxador')
    await wrapper.get('input[name="quantity-item-puxador"]').setValue('2')
    await submit(wrapper)

    const product = wrapper.emitted('add')![0]![0] as LineProduct
    expect(product).toEqual({
      origin: { kind: 'custom' },
      name: 'Janela sob medida',
      items: [
        { itemId: 'item-vidro-b', name: 'Vidro B', pricingUnit: 'perSquareMeter', priceCents: 24000, quantity: 1 },
        { itemId: 'item-puxador', name: 'Puxador', pricingUnit: 'perUnit', priceCents: 1800, quantity: 2 }
      ]
    })
  })

  it('goes back', async () => {
    const wrapper = await mountForm()
    await buttonNamed(wrapper, 'Voltar')!.trigger('click')
    expect(wrapper.emitted('back')).toHaveLength(1)
  })
})
