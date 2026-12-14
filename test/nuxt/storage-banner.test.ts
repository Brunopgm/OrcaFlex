import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import StorageBanner from '~/components/StorageBanner.vue'

describe('StorageBanner', () => {
  it('shows nothing when data loaded normally', async () => {
    for (const status of ['loading', 'empty', 'ok'] as const) {
      for (const dataSet of ['catalog', 'quotes', 'draft'] as const) {
        const wrapper = await mountSuspended(StorageBanner, { props: { status, dataSet } })
        expect(wrapper.text()).toBe('')
      }
    }
  })

  it.each([
    ['catalog', 'Os dados do catálogo salvos neste navegador não puderam ser lidos.', 'o catálogo começou vazio'],
    ['quotes', 'Os orçamentos salvos neste navegador não puderam ser lidos.', 'a lista de orçamentos começou vazia'],
    ['draft', 'O orçamento em andamento guardado neste navegador não pôde ser lido.', 'a simulação começou vazia']
  ] as const)('warns about unreadable %s data', async (dataSet, title, detail) => {
    const wrapper = await mountSuspended(StorageBanner, { props: { status: 'reset', dataSet } })
    expect(wrapper.get('[role="alert"]').text()).toContain(title)
    expect(wrapper.text()).toContain('Uma cópia')
    expect(wrapper.text()).toContain(detail)
  })

  it('asks to dismiss the reset warning', async () => {
    const wrapper = await mountSuspended(StorageBanner, { props: { status: 'reset', dataSet: 'quotes' } })
    await wrapper.get('button[data-slot="close"]').trigger('click')
    expect(wrapper.emitted('dismiss')).toHaveLength(1)
  })

  it.each(['catalog', 'quotes', 'draft'] as const)('explains %s data saved by a newer app version', async (dataSet) => {
    const wrapper = await mountSuspended(StorageBanner, { props: { status: 'newerVersion', dataSet } })
    expect(wrapper.get('[role="alert"]').text()).toContain('versão mais nova do OrcaFlex')
    expect(wrapper.text()).toContain('Atualize a página')
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it.each([
    ['catalog', 'Não é possível salvar o catálogo neste navegador no momento.'],
    ['quotes', 'Não é possível salvar orçamentos neste navegador no momento.'],
    ['draft', 'Não é possível guardar o orçamento em andamento neste navegador no momento.']
  ] as const)('shows a permanent banner when saving %s is disabled', async (dataSet, title) => {
    const wrapper = await mountSuspended(StorageBanner, { props: { status: 'savingDisabled', dataSet } })
    expect(wrapper.get('[role="alert"]').text()).toContain(title)
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
