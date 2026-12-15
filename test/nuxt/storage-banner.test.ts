import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ServerDataBanner from '~/components/ServerDataBanner.vue'
import StorageBanner from '~/components/StorageBanner.vue'

describe('StorageBanner (quote being built, in this browser)', () => {
  it('shows nothing when the draft loaded normally', async () => {
    for (const status of ['loading', 'empty', 'ok'] as const) {
      const wrapper = await mountSuspended(StorageBanner, { props: { status } })
      expect(wrapper.text()).toBe('')
    }
  })

  it('warns about an unreadable draft and can be dismissed', async () => {
    const wrapper = await mountSuspended(StorageBanner, { props: { status: 'reset' } })
    expect(wrapper.get('[role="alert"]').text()).toContain('O orçamento em andamento guardado neste navegador não pôde ser lido.')
    expect(wrapper.text()).toContain('a simulação começou vazia')
    await wrapper.get('button[data-slot="close"]').trigger('click')
    expect(wrapper.emitted('dismiss')).toHaveLength(1)
  })

  it('explains a draft saved by a newer app version', async () => {
    const wrapper = await mountSuspended(StorageBanner, { props: { status: 'newerVersion' } })
    expect(wrapper.get('[role="alert"]').text()).toContain('versão mais nova do OrcaFlex')
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('shows a permanent banner when the draft cannot be kept', async () => {
    const wrapper = await mountSuspended(StorageBanner, { props: { status: 'savingDisabled' } })
    expect(wrapper.get('[role="alert"]').text()).toContain('Não é possível guardar o orçamento em andamento neste navegador no momento.')
    expect(wrapper.find('button').exists()).toBe(false)
  })
})

describe('ServerDataBanner (catalog and saved quotes, from the server)', () => {
  it('tells a server error apart from a lost connection', async () => {
    const server = await mountSuspended(ServerDataBanner, { props: { status: 'serverError', dataSet: 'catalog' } })
    expect(server.text()).toContain('O servidor encontrou um erro')
    expect(server.text()).not.toContain('conexão')
    const offline = await mountSuspended(ServerDataBanner, { props: { status: 'loadFailed', dataSet: 'catalog' } })
    expect(offline.text()).toContain('Sem conexão com o servidor')
  })

  it('explains an expired sign-in and offers a retry', async () => {
    const wrapper = await mountSuspended(ServerDataBanner, { props: { status: 'unauthenticated', dataSet: 'quotes' } })
    expect(wrapper.get('[role="alert"]').text()).toContain('Não foi possível carregar os orçamentos salvos.')
    expect(wrapper.text()).toContain('Sua sessão expirou')
    expect(wrapper.findAll('button').some(button => button.text() === 'Tentar de novo')).toBe(true)
  })

  it('shows nothing unless loading failed', async () => {
    for (const status of ['loading', 'empty', 'ok'] as const) {
      const wrapper = await mountSuspended(ServerDataBanner, { props: { status, dataSet: 'catalog' } })
      expect(wrapper.text()).toBe('')
    }
  })

  it.each([
    ['catalog', 'Não foi possível carregar o catálogo.'],
    ['quotes', 'Não foi possível carregar os orçamentos salvos.']
  ] as const)('explains a failed %s load and offers a retry', async (dataSet, title) => {
    const wrapper = await mountSuspended(ServerDataBanner, { props: { status: 'loadFailed', dataSet } })
    expect(wrapper.get('[role="alert"]').text()).toContain(title)
    const retry = wrapper.findAll('button').find(button => button.text() === 'Tentar de novo')!
    await retry.trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })
})
