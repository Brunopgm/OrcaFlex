import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import ItemForm from '~/components/catalog/ItemForm.vue'
import { MESSAGES } from '#shared/catalog/validation'
import type { Item } from '#shared/catalog/types'

const vidroA: Item = { id: 'item-vidro-a', name: 'Vidro A', pricingUnit: 'perSquareMeter', priceCents: 18000, revision: 3 }

async function mountForm(props: Partial<InstanceType<typeof ItemForm>['$props']> = {}) {
  const save = vi.fn().mockResolvedValue({ ok: true, value: vidroA })
  const wrapper = await mountSuspended(ItemForm, { props: { save, ...props } })
  return { wrapper, save: (props.save as typeof save | undefined) ?? save }
}

async function submit(wrapper: Awaited<ReturnType<typeof mountForm>>['wrapper']) {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('ItemForm', () => {
  it('offers "Por metro" and saves a per-metre item', async () => {
    const { wrapper, save } = await mountForm()
    expect(wrapper.text()).toContain('Por metro')
    await wrapper.get('input[name="name"]').setValue('Perfil de alumínio')
    await wrapper.get('input[value="perMeter"]').setValue(true)
    await wrapper.get('input[name="price"]').setValue('25')
    await submit(wrapper)

    expect(save).toHaveBeenCalledWith({ name: 'Perfil de alumínio', pricingUnit: 'perMeter', priceCents: 2500 }, undefined)
  })

  it('saves a new item with the price in cents', async () => {
    const { wrapper, save } = await mountForm()
    await wrapper.get('input[name="name"]').setValue('  Vidro temperado ')
    await wrapper.get('input[value="perSquareMeter"]').setValue(true)
    await wrapper.get('input[name="price"]').setValue('1.250,5')
    await submit(wrapper)

    expect(save).toHaveBeenCalledWith({ name: '  Vidro temperado ', pricingUnit: 'perSquareMeter', priceCents: 125050 }, undefined)
    expect(wrapper.emitted('saved')?.[0]).toEqual([vidroA])
  })

  it('edits an item with its revision and shows its values', async () => {
    const { wrapper, save } = await mountForm({ item: vidroA })
    expect((wrapper.get('input[name="name"]').element as HTMLInputElement).value).toBe('Vidro A')
    expect((wrapper.get('input[name="price"]').element as HTMLInputElement).value).toBe('180,00')
    await submit(wrapper)

    expect(save).toHaveBeenCalledWith({ name: 'Vidro A', pricingUnit: 'perSquareMeter', priceCents: 18000 }, { id: 'item-vidro-a', revision: 3 })
  })

  it('shows every field error and does not save', async () => {
    const { wrapper, save } = await mountForm()
    await wrapper.get('input[name="price"]').setValue('-3')
    await submit(wrapper)

    expect(save).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain(MESSAGES.itemNameRequired)
    expect(wrapper.text()).toContain(MESSAGES.pricingUnitRequired)
    expect(wrapper.text()).toContain(MESSAGES.priceInvalid)
  })

  it('shows the duplicate-name error from saving', async () => {
    const save = vi.fn().mockResolvedValue({ ok: false, reason: 'invalid', errors: { name: MESSAGES.itemNameTaken } })
    const { wrapper } = await mountForm({ item: vidroA, save })
    await submit(wrapper)
    expect(wrapper.text()).toContain(MESSAGES.itemNameTaken)
    expect(wrapper.emitted('saved')).toBeUndefined()
  })

  it('locks the unit when models use the item', async () => {
    const { wrapper } = await mountForm({ item: vidroA, lockedBy: ['Janela Padrão'] })
    expect(wrapper.get('input[value="perUnit"]').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('A cobrança não pode mudar enquanto o item for usado no modelo: Janela Padrão.')
  })

  it('shows the unit-locked result when another tab started using the item', async () => {
    const save = vi.fn().mockResolvedValue({ ok: false, reason: 'unitLocked', models: ['Nova janela'] })
    const { wrapper } = await mountForm({ item: vidroA, save })
    await submit(wrapper)
    expect(wrapper.text()).toContain('usado no modelo: Nova janela.')
  })

  it.each([
    ['conflict', 'Este item foi alterado por outra pessoa ou em outra aba.'],
    ['notFound', 'Este item foi excluído por outra pessoa ou em outra aba.'],
    ['saveFailed', 'Não foi possível salvar: sem conexão ou erro no servidor'],
    ['unauthenticated', 'Sua sessão expirou']
  ])('explains a %s result and keeps the typed values', async (reason, message) => {
    const save = vi.fn().mockResolvedValue({ ok: false, reason })
    const { wrapper } = await mountForm({ item: vidroA, save })
    await wrapper.get('input[name="name"]').setValue('Vidro A2')
    await submit(wrapper)

    expect(wrapper.get('[role="alert"]').text()).toContain(message)
    expect((wrapper.get('input[name="name"]').element as HTMLInputElement).value).toBe('Vidro A2')
  })

  it('emits cancel', async () => {
    const { wrapper } = await mountForm()
    await wrapper.get('button[type="button"]').trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })
})
