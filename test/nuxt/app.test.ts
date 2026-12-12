import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import App from '~/app.vue'

describe('App', () => {
  it('shows the product name', async () => {
    const wrapper = await mountSuspended(App)

    expect(wrapper.get('h1').text()).toBe('OrcaFlex')
  })
})
