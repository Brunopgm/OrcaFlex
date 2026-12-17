import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import TeamPage from '~/pages/equipe.vue'
import type { Member } from '#shared/access/types'

// Equipe reacts to a lost store or admin role on its actions the same way as on loading
// (ADR 0007). Fictitious people only.
const { navigate, refresh, lostAccess } = vi.hoisted(() => ({ navigate: vi.fn(), refresh: vi.fn(), lostAccess: vi.fn() }))

mockNuxtImport('navigateTo', () => navigate)
mockNuxtImport('useAuth', () => () => ({ user: ref({ name: 'Pessoa Teste', email: 'pessoa.teste@example.com' }) }))
mockNuxtImport('useAccount', () => () => ({ refresh, lostAccess }))

const members: Member[] = [
  { email: 'pessoa.teste@example.com', role: 'admin', addedAt: '2026-12-16T10:00:00.000Z', revision: 1 },
  { email: 'funcionaria.teste@example.com', role: 'employee', addedAt: '2026-12-16T10:00:00.000Z', revision: 1 }
]

beforeEach(() => {
  for (const mock of [navigate, refresh, lostAccess]) mock.mockReset()
  vi.spyOn(useNuxtApp().$teamRepository, 'load').mockResolvedValue({ status: 'ok', members })
})

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

async function removeEmployee() {
  const wrapper = await mountSuspended(TeamPage)
  await flushPromises()
  await wrapper.find('button[aria-label="Remover funcionaria.teste@example.com"]').trigger('click')
  await flushPromises()
  const confirm = [...document.body.querySelectorAll('[role="dialog"] button')].find(button => button.textContent?.trim() === 'Remover') as HTMLButtonElement
  confirm.click()
  await flushPromises()
  return wrapper
}

describe('Equipe actions', () => {
  it('erases the store\'s data when the store is gone (noStore)', async () => {
    vi.spyOn(useNuxtApp().$teamRepository, 'removeMember').mockResolvedValue({ ok: false, reason: 'noStore' })
    await removeEmployee()
    expect(lostAccess).toHaveBeenCalledOnce()
  })

  it('leaves Equipe when the person is no longer an admin (forbidden)', async () => {
    vi.spyOn(useNuxtApp().$teamRepository, 'removeMember').mockResolvedValue({ ok: false, reason: 'forbidden' })
    await removeEmployee()
    expect(refresh).toHaveBeenCalled()
    expect(navigate).toHaveBeenCalledWith('/orcamentos')
    expect(lostAccess).not.toHaveBeenCalled()
  })

  it('keeps the person on Equipe for other refusals', async () => {
    vi.spyOn(useNuxtApp().$teamRepository, 'removeMember').mockResolvedValue({ ok: false, reason: 'lastAdmin' })
    await removeEmployee()
    expect(document.body.textContent).toContain('A loja precisa de pelo menos um administrador.')
    expect(lostAccess).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })
})
