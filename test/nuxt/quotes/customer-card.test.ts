import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import CustomerCard from '~/components/quotes/CustomerCard.vue'
import { CUSTOMER_MESSAGES } from '#shared/quotes/validation'

const empty = () => ({ name: '', phone: '', email: '' })

describe('CustomerCard', () => {
  it('shows the fields and the automatic date', async () => {
    const wrapper = await mountSuspended(CustomerCard, { props: { customer: empty(), dateLabel: '12/12/2026' } })
    const text = wrapper.text()
    for (const label of ['Nome', 'Telefone', 'E-mail (opcional)', 'Data do orçamento (automática)']) expect(text).toContain(label)
    expect(wrapper.get('input[name="quoteDate"]').attributes('readonly')).toBeDefined()
    expect((wrapper.get('input[name="quoteDate"]').element as HTMLInputElement).value).toBe('12/12/2026')
  })

  it('emits the customer as typed', async () => {
    const wrapper = await mountSuspended(CustomerCard, { props: { customer: empty(), dateLabel: '12/12/2026' } })
    await wrapper.get('input[name="customerName"]').setValue('Maria Souza')
    expect(wrapper.emitted('update:customer')!.at(-1)).toEqual([{ name: 'Maria Souza', phone: '', email: '' }])
  })

  it('formats a valid phone when leaving the field and keeps an invalid one', async () => {
    const wrapper = await mountSuspended(CustomerCard, { props: { customer: { ...empty(), phone: '11900000001' }, dateLabel: '' } })
    await wrapper.get('input[name="customerPhone"]').trigger('blur')
    expect(wrapper.emitted('update:customer')!.at(-1)).toEqual([{ name: '', phone: '(11) 90000-0001', email: '' }])

    const invalid = await mountSuspended(CustomerCard, { props: { customer: { ...empty(), phone: '9000' }, dateLabel: '' } })
    await invalid.get('input[name="customerPhone"]').trigger('blur')
    expect(invalid.emitted('update:customer')).toBeUndefined()
  })

  it('checks a field when it is left, and only that field', async () => {
    const wrapper = await mountSuspended(CustomerCard, { props: { customer: { ...empty(), phone: '9000' }, dateLabel: '' } })
    expect(wrapper.text()).not.toContain(CUSTOMER_MESSAGES.phoneInvalid)

    await wrapper.get('input[name="customerPhone"]').trigger('blur')
    expect(wrapper.text()).toContain(CUSTOMER_MESSAGES.phoneInvalid)
    expect(wrapper.text()).not.toContain(CUSTOMER_MESSAGES.nameRequired)

    await wrapper.get('input[name="customerName"]').trigger('blur')
    expect(wrapper.text()).toContain(CUSTOMER_MESSAGES.nameRequired)
  })

  it('updates a shown message as the field is fixed, and forgets left fields once cleared', async () => {
    const wrapper = await mountSuspended(CustomerCard, { props: { customer: { ...empty(), email: 'maria@' }, dateLabel: '' } })
    await wrapper.get('input[name="customerEmail"]').trigger('blur')
    expect(wrapper.text()).toContain(CUSTOMER_MESSAGES.emailInvalid)

    await wrapper.setProps({ customer: { ...empty(), email: 'maria@exemplo.com' } })
    expect(wrapper.text()).not.toContain(CUSTOMER_MESSAGES.emailInvalid)

    await wrapper.setProps({ customer: empty() })
    await wrapper.setProps({ customer: { ...empty(), email: 'x' } })
    expect(wrapper.text()).not.toContain(CUSTOMER_MESSAGES.emailInvalid)
  })

  it('shows field errors', async () => {
    const wrapper = await mountSuspended(CustomerCard, {
      props: { customer: empty(), dateLabel: '', errors: { name: CUSTOMER_MESSAGES.nameRequired, phone: CUSTOMER_MESSAGES.phoneRequired } }
    })
    expect(wrapper.text()).toContain(CUSTOMER_MESSAGES.nameRequired)
    expect(wrapper.text()).toContain(CUSTOMER_MESSAGES.phoneRequired)
  })
})
