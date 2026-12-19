import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import QuoteActions from '~/components/quotes/QuoteActions.vue'
import { sampleQuote } from '~/pdf/sample-quote'

afterEach(() => {
  vi.unstubAllGlobals()
})

/** Menu items render in a portal on the document body. */
const menuItems = () => [...document.body.querySelectorAll('[role="menuitem"]')].map(item => item.textContent?.trim())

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

  it('opens the send menu after "Salvar e enviar" saved: only Baixar PDF where files cannot be shared', async () => {
    const wrapper = await mountSuspended(QuoteActions, { props: { sendMenu: null }, attachTo: document.body })
    expect(menuItems()).toEqual([])
    await wrapper.setProps({ sendMenu: sampleQuote() })
    await flushPromises()
    expect(menuItems()).toEqual(['Baixar PDF'])
    wrapper.unmount()
  })

  it('offers Enviar PDF first where the browser can share files', async () => {
    vi.stubGlobal('navigator', { ...navigator, share: vi.fn(), canShare: () => true })
    const wrapper = await mountSuspended(QuoteActions, { props: { sendMenu: null }, attachTo: document.body })
    await flushPromises()
    await wrapper.setProps({ sendMenu: sampleQuote() })
    await flushPromises()
    expect(menuItems()).toEqual(['Enviar PDF', 'Baixar PDF'])
    wrapper.unmount()
  })
})
