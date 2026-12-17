import { describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import EmailForm from '~/components/access/EmailForm.vue'
import TeamTable from '~/components/team/TeamTable.vue'
import StoreList from '~/components/stores/StoreList.vue'
import RequestsTable from '~/components/stores/RequestsTable.vue'
import type { Member, StoreRequest, StoreSummary } from '#shared/access/types'

// Equipe and Lojas building blocks. Fictitious people only; names are shown as text, never HTML.

describe('EmailForm', () => {
  async function form(save = vi.fn().mockResolvedValue({ ok: true, value: undefined }), withRole = true) {
    const wrapper = await mountSuspended(EmailForm, { props: { withRole, submitLabel: 'Adicionar', save } })
    return { wrapper, save }
  }

  it('checks the email and role before saving', async () => {
    const { wrapper, save } = await form()
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Informe um e-mail válido.')
    expect(wrapper.text()).toContain('Escolha a função.')
    expect(save).not.toHaveBeenCalled()
  })

  it('saves the email and role, and reports success', async () => {
    const { wrapper, save } = await form()
    await wrapper.find('input[type="email"]').setValue('nova.pessoa@example.com')
    await wrapper.find('input[value="employee"]').setValue(true)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(save).toHaveBeenCalledWith({ email: 'nova.pessoa@example.com', role: 'employee' })
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })

  it('without a role, adds an admin (Lojas recovery)', async () => {
    const { wrapper, save } = await form(undefined, false)
    expect(wrapper.find('input[type="radio"]').exists()).toBe(false)
    await wrapper.find('input[type="email"]').setValue('novo.admin@example.com')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(save).toHaveBeenCalledWith({ email: 'novo.admin@example.com', role: 'admin' })
  })

  it('shows the neutral refusal on the email field', async () => {
    const { wrapper } = await form(vi.fn().mockResolvedValue({ ok: false, reason: 'unavailable' }))
    await wrapper.find('input[type="email"]').setValue('outra.loja@example.com')
    await wrapper.find('input[value="admin"]').setValue(true)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Este e-mail não pode ser adicionado.')
    expect(wrapper.emitted('saved')).toBeUndefined()
  })
})

describe('TeamTable', () => {
  const members: Member[] = [
    { email: 'ana@example.com', name: 'Ana <b>Teste</b>', role: 'admin', addedAt: '2026-12-16T10:00:00.000Z', revision: 1 },
    { email: 'bia@example.com', role: 'employee', addedAt: '2026-12-16T10:00:00.000Z', revision: 1 }
  ]

  it('lists people as text, with role and actions', async () => {
    const wrapper = await mountSuspended(TeamTable, { props: { members, selfEmail: 'ana@example.com' } })
    expect(wrapper.text()).toContain('Ana <b>Teste</b>')
    expect(wrapper.find('b').exists()).toBe(false)
    expect(wrapper.text()).toContain('(você)')
    expect(wrapper.text()).toContain('Administrador')
    expect(wrapper.text()).toContain('Funcionário')
    await wrapper.find('button[aria-label="Remover bia@example.com"]').trigger('click')
    expect(wrapper.emitted('remove')![0]).toEqual([members[1]])
    await wrapper.find('button[aria-label="Tornar administrador: bia@example.com"]').trigger('click')
    expect(wrapper.emitted('toggleRole')![0]).toEqual([members[1]])
  })
})

describe('Lojas tables', () => {
  it('lists requests with approve and reject', async () => {
    const request: StoreRequest = { id: 'u1', storeName: 'Loja <i>Nova</i>', requesterEmail: 'nova@example.com', requesterName: 'Nova', status: 'pending', createdAt: '2026-12-16T10:00:00.000Z' }
    const wrapper = await mountSuspended(RequestsTable, { props: { requests: [request] } })
    expect(wrapper.text()).toContain('Loja <i>Nova</i>')
    expect(wrapper.find('i').exists()).toBe(false)
    await wrapper.find('button[aria-label="Aprovar Loja <i>Nova</i>"]').trigger('click')
    expect(wrapper.emitted('approve')![0]).toEqual([request])
  })

  it('lists stores with their admins, status and actions', async () => {
    const store: StoreSummary = { id: 's1', name: 'Loja Teste', status: 'suspended', createdAt: '2026-12-16T10:00:00.000Z', revision: 2, adminEmails: [] }
    const wrapper = await mountSuspended(StoreList, { props: { stores: [store] } })
    expect(wrapper.text()).toContain('Suspensa')
    expect(wrapper.text()).toContain('Sem administrador')
    await wrapper.find('button[aria-label="Reativar Loja Teste"]').trigger('click')
    expect(wrapper.emitted('toggleStatus')![0]).toEqual([store])
    await wrapper.find('button[aria-label="Adicionar administrador em Loja Teste"]').trigger('click')
    expect(wrapper.emitted('addAdmin')![0]).toEqual([store])
  })
})
