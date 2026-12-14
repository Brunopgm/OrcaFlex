import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import DefaultLayout from '~/layouts/default.vue'

describe('default layout', () => {
  it('shows the product name and the two sections', async () => {
    const wrapper = await mountSuspended(DefaultLayout)

    expect(wrapper.text()).toContain('OrcaFlex')
    const links = wrapper.findAll('aside a').map(link => [link.text(), link.attributes('href')])
    expect(links).toEqual([
      ['Orçamentos', '/orcamentos'],
      ['Cadastro de itens', '/cadastros']
    ])
  })

  it('does not offer "Sair" before login exists', async () => {
    const wrapper = await mountSuspended(DefaultLayout)
    expect(wrapper.text()).not.toContain('Sair')
  })
})
