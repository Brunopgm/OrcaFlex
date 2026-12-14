import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { VueWrapper } from '@vue/test-utils'
import QuoteActions from '~/components/quotes/QuoteActions.vue'

const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button').find(candidate => candidate.text() === label)!

describe('QuoteActions', () => {
  it('emits save, send and clear', async () => {
    const wrapper = await mountSuspended(QuoteActions, { props: {} })
    await button(wrapper, 'Salvar orçamento').trigger('click')
    await button(wrapper, 'Salvar e enviar').trigger('click')
    await button(wrapper, 'Limpar').trigger('click')
    expect(wrapper.emitted('save')).toHaveLength(1)
    expect(wrapper.emitted('send')).toHaveLength(1)
    expect(wrapper.emitted('clear')).toHaveLength(1)
  })

  it('disables the buttons while saving', async () => {
    const wrapper = await mountSuspended(QuoteActions, { props: { saving: true } })
    for (const label of ['Salvar orçamento', 'Salvar e enviar', 'Limpar']) {
      expect(button(wrapper, label).attributes('disabled')).toBeDefined()
    }
  })

  it('disables only the save buttons when saving is disabled', async () => {
    const wrapper = await mountSuspended(QuoteActions, { props: { savingDisabled: true } })
    expect(button(wrapper, 'Salvar orçamento').attributes('disabled')).toBeDefined()
    expect(button(wrapper, 'Salvar e enviar').attributes('disabled')).toBeDefined()
    expect(button(wrapper, 'Limpar').attributes('disabled')).toBeUndefined()
  })
})
