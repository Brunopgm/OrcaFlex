import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import LineCard from '~/components/quotes/LineCard.vue'
import { MEASURE_MESSAGES, QUANTITY_MESSAGES } from '#shared/quotes/measures'
import type { DraftLine } from '#shared/quotes/types'
import { draftLine, unitOnlyLine } from './fixtures'

const padrao = (overrides: Partial<DraftLine> = {}) => draftLine('model-padrao', overrides)
const lastLine = (wrapper: { emitted: (name: string) => unknown[][] | undefined }) => wrapper.emitted('update:line')!.at(-1)![0] as DraftLine

describe('LineCard', () => {
  it('shows items, area, unit price and subtotal of a valid line', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: padrao({ quantityText: '2', widthText: '1,00', lengthText: '1,20' }) } })
    const text = wrapper.text()
    expect(text).toContain('Janela Padrão')
    expect(text).toContain('Vidro A')
    expect(text).toContain('R$ 180,00 / m² · 1,20 m²')
    expect(text).toContain('Kit de instalação padrão')
    expect(wrapper.get('[data-testid="area"]').text()).toContain('1,20 m²')
    expect(wrapper.get('[data-testid="unit-price"]').text()).toContain('R$ 293,00')
    expect(wrapper.get('[data-testid="subtotal"]').text()).toContain('R$ 586,00')
  })

  it('shows "—" and no required errors while measurements are missing', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: padrao() } })
    expect(wrapper.get('[data-testid="subtotal"]').text()).toContain('—')
    expect(wrapper.get('[data-testid="area"]').text()).toContain('—')
    expect(wrapper.text()).not.toContain(MEASURE_MESSAGES.required)
  })

  it('shows required errors after a save attempt and format errors at once', async () => {
    const attempted = await mountSuspended(LineCard, { props: { line: padrao(), showErrors: true } })
    expect(attempted.text()).toContain(MEASURE_MESSAGES.required)

    const typed = await mountSuspended(LineCard, { props: { line: padrao({ widthText: '1,234', quantityText: '0' }) } })
    expect(typed.text()).toContain(MEASURE_MESSAGES.format)
    expect(typed.text()).toContain(QUANTITY_MESSAGES.invalid)
  })

  it('the + button turns an invalid quantity into 1', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: padrao({ quantityText: 'abc' }) } })
    await wrapper.get('button[aria-label="Aumentar quantidade"]').trigger('click')
    expect(lastLine(wrapper).quantityText).toBe('1')
  })

  it('changes the quantity with the buttons, within 1 to 999', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: padrao() } })
    expect(wrapper.get('button[aria-label="Diminuir quantidade"]').attributes('disabled')).toBeDefined()
    await wrapper.get('button[aria-label="Aumentar quantidade"]').trigger('click')
    expect(lastLine(wrapper).quantityText).toBe('2')

    const max = await mountSuspended(LineCard, { props: { line: padrao({ quantityText: '999' }) } })
    expect(max.get('button[aria-label="Aumentar quantidade"]').attributes('disabled')).toBeDefined()
    await max.get('button[aria-label="Diminuir quantidade"]').trigger('click')
    expect(lastLine(max).quantityText).toBe('998')
  })

  it('emits typed measurements', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: padrao() } })
    await wrapper.get('input[name="width"]').setValue('1,5')
    expect(lastLine(wrapper).widthText).toBe('1,5')
  })

  it('has no measurements for lines without per-m² items', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: unitOnlyLine({ quantityText: '3' }) } })
    expect(wrapper.find('input[name="width"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('4 × R$ 28,00')
    expect(wrapper.get('[data-testid="subtotal"]').text()).toContain('R$ 336,00')
  })

  it('explains a fixed price and ignores measurements for it', async () => {
    const line = padrao({ fixedPriceCents: 150000, widthText: '3,00', lengthText: '3,00' })
    const wrapper = await mountSuspended(LineCard, { props: { line } })
    expect(wrapper.text()).toContain('Preço fechado do modelo')
    expect(wrapper.get('[data-testid="subtotal"]').text()).toContain('R$ 1.500,00')
  })

  it('asks to remove the line', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: padrao() } })
    await wrapper.get('button[aria-label="Remover Janela Padrão"]').trigger('click')
    expect(wrapper.emitted('remove')).toHaveLength(1)
  })
})
