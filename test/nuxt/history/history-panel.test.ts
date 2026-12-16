import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import HistoryPanel from '~/components/history/HistoryPanel.vue'
import type { HistoryEntry } from '#shared/history/types'

// The "Alterações" panel (ADR 0008). Fictitious people only.
const { lostAccess } = vi.hoisted(() => ({ lostAccess: vi.fn() }))
mockNuxtImport('useAccount', () => () => ({ lostAccess }))

const entries: HistoryEntry[] = [
  {
    id: 'h2',
    entity: 'item',
    entityId: 'i1',
    label: 'Vidro',
    action: 'updated',
    at: '2026-12-16T15:10:00.000Z',
    by: { name: '<b>Ana</b>', role: 'admin' },
    changes: [{ kind: 'field', field: 'priceCents', from: 12000, to: 13500 }]
  },
  { id: 'h1', entity: 'item', entityId: 'i1', label: 'Vidro', action: 'created', at: '2026-12-15T09:05:00.000Z', by: { name: 'Bia', role: 'employee' }, changes: [] }
]

const target = { entity: 'item' as const, id: 'i1', title: 'Vidro' }
const panelText = () => document.body.querySelector('[role="dialog"]')?.textContent ?? ''

async function mountPanel() {
  const wrapper = await mountSuspended(HistoryPanel, { props: { target } })
  await flushPromises()
  return wrapper
}

afterEach(() => {
  vi.restoreAllMocks()
  lostAccess.mockReset()
  document.body.innerHTML = ''
})

describe('HistoryPanel', () => {
  it('loads the record\'s entries and lists them as text, newest first', async () => {
    const load = vi.spyOn(useNuxtApp().$historyRepository, 'load').mockResolvedValue({ status: 'ok', entries })
    await mountPanel()
    expect(load).toHaveBeenCalledWith('item', 'i1')
    const items = [...document.body.querySelectorAll('[data-testid="history-entry"]')].map(entry => entry.textContent)
    expect(items).toHaveLength(2)
    expect(items[0]).toContain('<b>Ana</b> (administrador)')
    expect(items[0]).toContain('Editou')
    expect(items[0]).toContain('Preço: R$ 120,00 → R$ 135,00')
    expect(items[1]).toContain('Bia (funcionário)')
    expect(items[1]).toContain('Criou')
    expect(document.body.querySelector('[role="dialog"] b')).toBeNull()
    expect(panelText()).toContain('Alterações · Vidro')
  })

  it('says when nothing was recorded', async () => {
    vi.spyOn(useNuxtApp().$historyRepository, 'load').mockResolvedValue({ status: 'empty', entries: [] })
    await mountPanel()
    expect(panelText()).toContain('Nenhuma alteração registrada.')
  })

  it('shows an error with a retry', async () => {
    const load = vi.spyOn(useNuxtApp().$historyRepository, 'load')
      .mockResolvedValueOnce({ status: 'loadFailed', entries: [] })
      .mockResolvedValueOnce({ status: 'ok', entries })
    await mountPanel()
    expect(panelText()).toContain('Não foi possível carregar as alterações.')
    const retry = [...document.body.querySelectorAll('button')].find(button => button.textContent?.trim() === 'Tentar de novo')!
    retry.click()
    await flushPromises()
    expect(load).toHaveBeenCalledTimes(2)
    expect(document.body.querySelectorAll('[data-testid="history-entry"]')).toHaveLength(2)
  })

  it('erases the store\'s data when the person lost access (noStore)', async () => {
    vi.spyOn(useNuxtApp().$historyRepository, 'load').mockResolvedValue({ status: 'noStore', entries: [] })
    await mountPanel()
    expect(lostAccess).toHaveBeenCalledOnce()
  })
})
