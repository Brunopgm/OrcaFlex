import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { VueWrapper } from '@vue/test-utils'
import ClearConfirmation from '~/components/quotes/ClearConfirmation.vue'

const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button').find(candidate => candidate.text() === label)!

describe('ClearConfirmation', () => {
  it('explains what is cleared and confirms', async () => {
    const wrapper = await mountSuspended(ClearConfirmation)
    expect(wrapper.text()).toContain('O cliente e os produtos desta simulação serão apagados. Esta ação não pode ser desfeita.')
    await button(wrapper, 'Limpar').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
    expect(wrapper.emitted('cancel')).toBeUndefined()
  })

  it('cancels', async () => {
    const wrapper = await mountSuspended(ClearConfirmation)
    await button(wrapper, 'Cancelar').trigger('click')
    expect(wrapper.emitted('cancel')).toHaveLength(1)
    expect(wrapper.emitted('confirm')).toBeUndefined()
  })
})
