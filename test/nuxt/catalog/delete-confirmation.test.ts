import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import DeleteConfirmation from '~/components/catalog/DeleteConfirmation.vue'
import type { CatalogResult } from '~/data/catalog-repository'

type Remove = () => Promise<CatalogResult<undefined>>

async function mountConfirmation(props: { kind?: 'item' | 'model', blockedBy?: string[], savingDisabled?: boolean, remove?: ReturnType<typeof vi.fn<Remove>> } = {}) {
  const remove = props.remove ?? vi.fn<Remove>().mockResolvedValue({ ok: true, value: undefined })
  const wrapper = await mountSuspended(DeleteConfirmation, { props: { kind: 'item', name: 'Puxador', ...props, remove } })
  return { wrapper, remove }
}

const button = (wrapper: Awaited<ReturnType<typeof mountConfirmation>>['wrapper'], label: string) =>
  wrapper.findAll('button').find(candidate => candidate.text() === label)

describe('DeleteConfirmation', () => {
  it('asks before deleting and deletes on confirm', async () => {
    const { wrapper, remove } = await mountConfirmation()
    expect(wrapper.text()).toContain('“Puxador” será excluído. Esta ação não pode ser desfeita.')
    expect(remove).not.toHaveBeenCalled()

    await button(wrapper, 'Excluir')!.trigger('click')
    await flushPromises()
    expect(remove).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('deleted')).toHaveLength(1)
  })

  it('cancels without deleting', async () => {
    const { wrapper, remove } = await mountConfirmation({ kind: 'model' })
    expect(wrapper.text()).toContain('“Puxador” será excluído.')
    await button(wrapper, 'Cancelar')!.trigger('click')
    expect(remove).not.toHaveBeenCalled()
    expect(wrapper.emitted('cancel')).toHaveLength(1)
  })

  it('explains a blocked delete and offers no delete button', async () => {
    const { wrapper } = await mountConfirmation({ blockedBy: ['Janela Stanley', 'Janela Stanley com tela'] })
    expect(wrapper.get('[role="alert"]').text())
      .toBe('Este item não pode ser excluído porque é usado nos modelos: Janela Stanley, Janela Stanley com tela.')
    expect(button(wrapper, 'Excluir')).toBeUndefined()
    expect(button(wrapper, 'Fechar')).toBeDefined()
  })

  it('shows a delete blocked by another tab and hides the delete button', async () => {
    const remove = vi.fn<Remove>().mockResolvedValue({ ok: false, reason: 'inUse', models: ['Nova janela'] })
    const { wrapper } = await mountConfirmation({ remove })
    await button(wrapper, 'Excluir')!.trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('usado no modelo: Nova janela.')
    expect(button(wrapper, 'Excluir')).toBeUndefined()
    expect(wrapper.emitted('deleted')).toBeUndefined()
  })

  it('explains a stale delete', async () => {
    const remove = vi.fn<Remove>().mockResolvedValue({ ok: false, reason: 'conflict' })
    const { wrapper } = await mountConfirmation({ kind: 'model', remove })
    await button(wrapper, 'Excluir')!.trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Este modelo foi alterado por outra pessoa ou em outra aba.')
  })

  it('disables deleting while saving is disabled', async () => {
    const { wrapper } = await mountConfirmation({ savingDisabled: true })
    expect(button(wrapper, 'Excluir')!.attributes('disabled')).toBeDefined()
  })
})
