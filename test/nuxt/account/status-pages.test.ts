import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import RegisterStorePage from '~/pages/cadastro-loja.vue'
import AccessPage from '~/pages/acesso.vue'
import type { Me } from '#shared/access/types'

// Fictitious people only.
const { navigate, refresh, state } = vi.hoisted(() => ({
  navigate: vi.fn(),
  refresh: vi.fn(),
  state: { me: null as Me | null, status: 'ok' as string }
}))

mockNuxtImport('navigateTo', () => navigate)
mockNuxtImport('useAuth', () => () => ({ user: ref({ name: 'Pessoa Teste', email: 'pessoa.teste@example.com' }), signOut: vi.fn() }))
mockNuxtImport('useAccount', () => () => ({ me: ref(state.me), status: ref(state.status), refresh }))

const base = { email: 'pessoa.teste@example.com', name: 'Pessoa Teste' }

beforeEach(() => {
  navigate.mockReset()
  refresh.mockReset()
  state.status = 'ok'
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Cadastrar minha loja', () => {
  async function submit(name: string) {
    const wrapper = await mountSuspended(RegisterStorePage)
    await wrapper.find('input').setValue(name)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    return wrapper
  }

  it('sends the request, then shows its status', async () => {
    const send = vi.spyOn(useNuxtApp().$accountRepository, 'requestStore').mockResolvedValue({ ok: true, value: { storeName: 'Loja Nova', status: 'pending' } })
    await submit('Loja Nova')
    expect(send).toHaveBeenCalledWith('Loja Nova')
    expect(refresh).toHaveBeenCalled()
    expect(navigate).toHaveBeenCalledWith('/acesso')
  })

  it('shows a name error on the field', async () => {
    vi.spyOn(useNuxtApp().$accountRepository, 'requestStore').mockResolvedValue({ ok: false, reason: 'invalid', errors: { name: 'Já existe uma loja com esse nome.' } })
    const wrapper = await submit('Loja')
    expect(wrapper.text()).toContain('Já existe uma loja com esse nome.')
    expect(navigate).not.toHaveBeenCalled()
  })

  it('explains a failed request and keeps what was typed', async () => {
    vi.spyOn(useNuxtApp().$accountRepository, 'requestStore').mockResolvedValue({ ok: false, reason: 'saveFailed' })
    const wrapper = await submit('Loja Nova')
    expect(wrapper.find('[role="alert"]').text()).toContain('Não foi possível salvar')
    expect((wrapper.find('input').element as HTMLInputElement).value).toBe('Loja Nova')
  })
})

describe('Acesso', () => {
  it.each([
    ['a pending request', { ...base, kind: 'none', request: { storeName: 'Loja <b>Nova</b>', status: 'pending' } }, 'Solicitação enviada'],
    ['a rejected request', { ...base, kind: 'none', request: { storeName: 'Loja <b>Nova</b>', status: 'rejected' } }, 'Solicitação recusada'],
    ['a suspended store', { ...base, kind: 'member', store: { name: 'Loja <b>Nova</b>', role: 'admin', status: 'suspended' } }, 'Loja suspensa']
  ] as const)('explains %s, showing names as text', async (_case, me, title) => {
    state.me = me as Me
    const wrapper = await mountSuspended(AccessPage)
    expect(wrapper.find('h1').text()).toBe(title)
    expect(wrapper.text()).toContain('Loja <b>Nova</b>')
    expect(wrapper.findAll('button').some(button => button.text() === 'Sair')).toBe(true)
    expect(wrapper.find('b').exists()).toBe(false)
  })

  it('offers a retry when access could not be checked', async () => {
    state.me = null
    state.status = 'loadFailed'
    const wrapper = await mountSuspended(AccessPage)
    expect(wrapper.find('h1').text()).toBe('Não foi possível verificar seu acesso')
    await wrapper.findAll('button').find(button => button.text() === 'Tentar de novo')!.trigger('click')
    await flushPromises()
    expect(refresh).toHaveBeenCalled()
  })

  it('cancels a pending request', async () => {
    state.me = { ...base, kind: 'none', request: { storeName: 'Loja Nova', status: 'pending' } }
    const cancel = vi.spyOn(useNuxtApp().$accountRepository, 'cancelRequest').mockResolvedValue({ ok: true, value: undefined })
    const wrapper = await mountSuspended(AccessPage)
    await wrapper.findAll('button').find(button => button.text() === 'Cancelar solicitação')!.trigger('click')
    await flushPromises()
    expect(cancel).toHaveBeenCalled()
    expect(refresh).toHaveBeenCalled()
    expect(navigate).toHaveBeenCalled()
  })
})
