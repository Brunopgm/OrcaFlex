import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import ModelForm from '~/components/catalog/ModelForm.vue'
import { MESSAGES } from '#shared/catalog/validation'
import { sampleCatalog } from '../../support/sample-catalog'
import type { Model, ModelInput } from '#shared/catalog/types'
import type { ModelErrors } from '#shared/catalog/validation'
import type { CatalogResult, RecordRef } from '~/data/catalog-repository'

type Save = (input: ModelInput, target?: RecordRef) => Promise<CatalogResult<Model, ModelErrors>>

const catalog = sampleCatalog()
const stanley = { ...catalog.models[2]!, revision: 2 }

async function mountForm(props: { model?: Model, save?: ReturnType<typeof vi.fn<Save>> } = {}) {
  const save = props.save ?? vi.fn<Save>().mockResolvedValue({ ok: true, value: stanley })
  const wrapper = await mountSuspended(ModelForm, { props: { catalog, ...props, save } })
  return { wrapper, save }
}

async function submit(wrapper: Awaited<ReturnType<typeof mountForm>>['wrapper']) {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('ModelForm', () => {
  it('shows the model items, with quantity fields only for per-unit items', async () => {
    const { wrapper } = await mountForm({ model: stanley })

    const rows = wrapper.findAll('[data-testid="model-item"]')
    expect(rows.map(row => row.find('[data-testid="model-item-name"]').text())).toEqual(['Vidro A', 'Trilho', 'Roldanas', 'Fechadura/trinco'])
    expect(rows[0]!.find('input').exists()).toBe(false)
    expect(rows[0]!.text()).toContain('por m²')
    expect((rows[2]!.get('input').element as HTMLInputElement).value).toBe('4')
  })

  it('saves edits with the revision, quantities and fixed price', async () => {
    const { wrapper, save } = await mountForm({ model: stanley })
    await wrapper.get('input[name="quantity-item-roldanas"]').setValue('6')
    await wrapper.get('button[aria-label="Remover Trilho"]').trigger('click')
    await wrapper.get('input[name="fixedPrice"]').setValue('1.500,00')
    await submit(wrapper)

    expect(save).toHaveBeenCalledWith({
      name: 'Janela Stanley',
      items: [{ itemId: 'item-vidro-a', quantity: 1 }, { itemId: 'item-roldanas', quantity: 6 }, { itemId: 'item-fechadura', quantity: 1 }],
      fixedPriceCents: 150000
    }, { id: 'model-stanley', revision: 2 })
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })

  it('leaves the fixed price out when empty', async () => {
    const { wrapper, save } = await mountForm({ model: { ...stanley, fixedPriceCents: 1000 } })
    expect((wrapper.get('input[name="fixedPrice"]').element as HTMLInputElement).value).toBe('10,00')
    await wrapper.get('input[name="fixedPrice"]').setValue('')
    await submit(wrapper)
    expect(save.mock.calls[0]![0].fixedPriceCents).toBeUndefined()
  })

  it('requires a name and at least one item', async () => {
    const { wrapper, save } = await mountForm()
    await submit(wrapper)
    expect(save).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(MESSAGES.modelNameRequired)
    expect(wrapper.text()).toContain(MESSAGES.modelItemsRequired)
  })

  it('rejects a duplicate name, a bad quantity and a bad fixed price', async () => {
    const { wrapper, save } = await mountForm({ model: stanley })
    await wrapper.get('input[name="name"]').setValue('janela padrao')
    await wrapper.get('input[name="quantity-item-roldanas"]').setValue('0')
    await wrapper.get('input[name="fixedPrice"]').setValue('abc')
    await submit(wrapper)

    expect(save).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(MESSAGES.modelNameTaken)
    expect(wrapper.text()).toContain(MESSAGES.quantityInvalid)
    expect(wrapper.text()).toContain(MESSAGES.priceInvalid)
  })

  it('explains a stale save and keeps the typed values', async () => {
    const save = vi.fn<Save>().mockResolvedValue({ ok: false, reason: 'conflict' })
    const { wrapper } = await mountForm({ model: stanley, save })
    await wrapper.get('input[name="name"]').setValue('Stanley nova')
    await submit(wrapper)

    expect(wrapper.get('[role="alert"]').text()).toContain('Este modelo foi alterado por outra pessoa ou em outra aba.')
    expect((wrapper.get('input[name="name"]').element as HTMLInputElement).value).toBe('Stanley nova')
  })

  it('shows item errors returned by saving', async () => {
    const save = vi.fn<Save>().mockResolvedValue({ ok: false, reason: 'invalid', errors: { items: MESSAGES.modelItemUnknown } })
    const { wrapper } = await mountForm({ model: stanley, save })
    await submit(wrapper)
    expect(wrapper.text()).toContain(MESSAGES.modelItemUnknown)
  })
})
