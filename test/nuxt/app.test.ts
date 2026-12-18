import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import DefaultLayout from '~/layouts/default.vue'
import type { Me } from '#shared/access/types'

// Fictitious people only.
const base = { email: 'pessoa.teste@example.com', name: 'Pessoa Teste' }

async function layoutFor(me: Me) {
  useState<Me | null>('account-me').value = me
  const wrapper = await mountSuspended(DefaultLayout)
  return { wrapper, links: wrapper.findAll('aside a').map(link => [link.text(), link.attributes('href')]) }
}

describe('default layout', () => {
  it('shows an employee the store name and the two store sections', async () => {
    const { wrapper, links } = await layoutFor({ ...base, kind: 'member', store: { name: 'Loja <i>Teste</i>', role: 'employee', status: 'active' } })
    expect(wrapper.text()).toContain('OrcaFlex')
    expect(wrapper.find('aside [data-testid="store-name"]').text()).toBe('Loja <i>Teste</i>')
    expect(wrapper.find('aside i').exists()).toBe(false)
    expect(links).toEqual([
      ['Orçamentos', '/orcamentos'],
      ['Cadastro de itens', '/cadastros']
    ])
  })

  it('adds Equipe and Dados da loja for a store admin', async () => {
    const { links } = await layoutFor({ ...base, kind: 'member', store: { name: 'Loja Teste', role: 'admin', status: 'active' } })
    expect(links).toEqual([
      ['Orçamentos', '/orcamentos'],
      ['Cadastro de itens', '/cadastros'],
      ['Equipe', '/equipe'],
      ['Dados da loja', '/loja']
    ])
  })

  it('shows the platform admin only Lojas, and no store banners', async () => {
    const { wrapper, links } = await layoutFor({ ...base, kind: 'platformAdmin' })
    expect(links).toEqual([['Lojas', '/lojas']])
    expect(wrapper.find('[data-testid="store-name"]').exists()).toBe(false)
  })
})
