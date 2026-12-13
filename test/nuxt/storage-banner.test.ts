import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import StorageBanner from '~/components/StorageBanner.vue'

describe('StorageBanner', () => {
  it('shows nothing when data loaded normally', async () => {
    for (const status of ['loading', 'empty', 'ok'] as const) {
      const wrapper = await mountSuspended(StorageBanner, { props: { status } })
      expect(wrapper.text()).toBe('')
    }
  })

  it('warns that unreadable data was backed up and the sample catalog restored', async () => {
    const wrapper = await mountSuspended(StorageBanner, { props: { status: 'reset' } })
    expect(wrapper.get('[role="alert"]').text()).toContain('não puderam ser lidos')
    expect(wrapper.text()).toContain('catálogo de exemplo')
  })

  it('lets the reset warning be dismissed', async () => {
    const wrapper = await mountSuspended(StorageBanner, { props: { status: 'reset' } })
    await wrapper.get('button[data-slot="close"]').trigger('click')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('shows a permanent banner when saving is disabled', async () => {
    const wrapper = await mountSuspended(StorageBanner, { props: { status: 'savingDisabled' } })
    expect(wrapper.get('[role="alert"]').text()).toContain('Não é possível salvar neste navegador no momento')
    expect(wrapper.find('button').exists()).toBe(false)
  })
})
