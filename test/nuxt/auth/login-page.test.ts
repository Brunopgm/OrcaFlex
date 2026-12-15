import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import LoginPage from '~/pages/login.vue'

const { signInWithGoogle, navigate } = vi.hoisted(() => ({ signInWithGoogle: vi.fn(), navigate: vi.fn() }))

mockNuxtImport('useAuth', () => () => ({ signInWithGoogle }))
mockNuxtImport('navigateTo', () => navigate)
mockNuxtImport('useRoute', () => () => ({ query: { redirect: '/cadastros' } }))

beforeEach(() => {
  signInWithGoogle.mockReset()
  navigate.mockReset()
})

async function pressSignIn() {
  const wrapper = await mountSuspended(LoginPage)
  await wrapper.find('button').trigger('click')
  await flushPromises()
  return wrapper
}

describe('login page', () => {
  it('offers Google sign-in', async () => {
    const wrapper = await mountSuspended(LoginPage)
    expect(wrapper.text()).toContain('Entrar no OrcaFlex')
    expect(wrapper.find('button').text()).toBe('Entrar com Google')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('returns to the page asked for after signing in', async () => {
    signInWithGoogle.mockResolvedValue(undefined)
    const wrapper = await pressSignIn()
    expect(navigate).toHaveBeenCalledWith('/cadastros')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('explains a closed or blocked popup and stays', async () => {
    signInWithGoogle.mockResolvedValue('cancelled')
    const wrapper = await pressSignIn()
    expect(wrapper.find('[role="alert"]').text()).toContain('permita pop-ups')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('explains other failures and stays', async () => {
    signInWithGoogle.mockResolvedValue('failed')
    const wrapper = await pressSignIn()
    expect(wrapper.find('[role="alert"]').text()).toContain('Verifique a conexão')
    expect(navigate).not.toHaveBeenCalled()
  })
})
