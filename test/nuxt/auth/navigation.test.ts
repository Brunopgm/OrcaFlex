import { describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import AppNavigation from '~/components/AppNavigation.vue'

const { state, signOut } = vi.hoisted(() => ({
  state: { user: null as null | { name: string, email: string } },
  signOut: vi.fn()
}))

mockNuxtImport('useAuth', () => () => ({ user: ref(state.user), signOut }))

describe('navigation', () => {
  it('shows the signed-in person as text and signs out on "Sair"', async () => {
    state.user = { name: 'Pessoa <b>Teste</b>', email: 'pessoa.teste@example.com' }
    const wrapper = await mountSuspended(AppNavigation)

    expect(wrapper.text()).toContain('Pessoa <b>Teste</b>')
    expect(wrapper.find('b').exists()).toBe(false)
    expect(wrapper.text()).toContain('pessoa.teste@example.com')

    const button = wrapper.findAll('button').find(b => b.text() === 'Sair')!
    await button.trigger('click')
    await flushPromises()
    expect(signOut).toHaveBeenCalledOnce()
  })

  it('offers no "Sair" while signed out', async () => {
    state.user = null
    const wrapper = await mountSuspended(AppNavigation)
    expect(wrapper.text()).not.toContain('Sair')
  })
})
