import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import StorePage from '~/pages/loja.vue'
import type { StoreProfile } from '#shared/store/types'

// "Dados da loja" (step 10): live preview, save with revision, logo availability, lost access.
// Fictitious store data only.
const { navigate, refresh, lostAccess } = vi.hoisted(() => ({ navigate: vi.fn(), refresh: vi.fn(), lostAccess: vi.fn() }))

mockNuxtImport('navigateTo', () => navigate)
mockNuxtImport('useAccount', () => () => ({ refresh, lostAccess }))

const profile: StoreProfile = {
  displayName: 'Loja Exemplo', document: '', phone: '', email: '', address: '', website: '',
  validityDays: 7, defaultNotes: '', pdfColor: 'teal', hasLogo: false, revision: 2
}

function repository() {
  return useNuxtApp().$storeProfileRepository
}

beforeEach(() => {
  for (const mock of [navigate, refresh, lostAccess]) mock.mockReset()
  vi.spyOn(repository(), 'load').mockResolvedValue({ status: 'ok', view: { profile, logoUploads: false } })
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function mountPage() {
  const wrapper = await mountSuspended(StorePage)
  await flushPromises()
  return wrapper
}

describe('Dados da loja', () => {
  it('fills the form and updates the preview as the person types', async () => {
    const wrapper = await mountPage()
    expect((wrapper.get('input[name="displayName"]').element as HTMLInputElement).value).toBe('Loja Exemplo')
    const preview = () => wrapper.get('[data-testid="pdf-preview"]').text()
    expect(preview()).toContain('Loja Exemplo')
    expect(preview()).not.toContain('CNPJ')

    await wrapper.get('input[name="document"]').setValue('00000000000191')
    expect((wrapper.get('input[name="document"]').element as HTMLInputElement).value).toBe('00.000.000/0001-91')
    await wrapper.get('input[name="address"]').setValue('Rua das Flores, 100')
    await wrapper.get('textarea[name="defaultNotes"]').setValue('Pagamento na entrega.')
    expect(preview()).toContain('CNPJ 00.000.000/0001-91')
    expect(preview()).toContain('Rua das Flores, 100')
    expect(preview()).toContain('Pagamento na entrega.')
  })

  it('saves the typed profile with its revision', async () => {
    const save = vi.spyOn(repository(), 'save').mockResolvedValue({ ok: true, value: { ...profile, phone: '11900000000', revision: 3 } })
    const wrapper = await mountPage()
    await wrapper.get('input[name="phone"]').setValue('11900000000')
    await wrapper.get('button[aria-label="Azul"]').trigger('click')
    await wrapper.get('button[aria-label="Aumentar validade"]').trigger('click')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ phone: '11900000000', pdfColor: 'blue', validityDays: 8 }), 2)
  })

  it('shows field errors without saving', async () => {
    const save = vi.spyOn(repository(), 'save')
    const wrapper = await mountPage()
    await wrapper.get('input[name="displayName"]').setValue('')
    await wrapper.get('input[name="document"]').setValue('123')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(save).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Informe o nome da loja.')
    expect(wrapper.text()).toContain('Informe um CPF ou CNPJ válido.')
  })

  it('explains that logo uploads are not available yet', async () => {
    const wrapper = await mountPage()
    expect(wrapper.text()).toContain('O envio de logo ainda não está disponível.')
    const choose = wrapper.findAll('button').find(button => button.text().includes('Escolher imagem'))!
    expect(choose.attributes('disabled')).toBeDefined()
  })

  it('leaves when the person is no longer an admin', async () => {
    vi.spyOn(repository(), 'save').mockResolvedValue({ ok: false, reason: 'forbidden' })
    const wrapper = await mountPage()
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(refresh).toHaveBeenCalled()
    expect(navigate).toHaveBeenCalledWith('/orcamentos')
  })
})
