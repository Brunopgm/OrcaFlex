import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import LineCard from '~/components/quotes/LineCard.vue'
import { MEASURE_MESSAGES, QUANTITY_MESSAGES } from '#shared/quotes/measures'
import type { DraftLine } from '#shared/quotes/types'
import { withDraftMeasures } from '../../support/measures'
import { draftLine, unitOnlyLine } from './fixtures'

const padrao = (overrides: Partial<DraftLine> = {}) => draftLine('model-padrao', overrides)
const measured = (overrides: Partial<DraftLine> = {}) => withDraftMeasures(padrao(overrides), '1,00', '1,20')
const lastLine = (wrapper: { emitted: (name: string) => unknown[][] | undefined }) => wrapper.emitted('update:line')!.at(-1)![0] as DraftLine

/** A custom product with a per-metre profile (R$ 25,00 / m) and a per-unit item. */
function profileLine(lengthText = ''): DraftLine {
  return unitOnlyLine({
    items: [
      { itemId: 'item-perfil', name: 'Perfil de alumínio', pricingUnit: 'perMeter', priceCents: 2500, quantityText: '2', widthText: '', lengthText },
      { itemId: 'item-roldanas', name: 'Roldanas', pricingUnit: 'perUnit', priceCents: 2800, quantityText: '4', widthText: '', lengthText: '' }
    ]
  })
}

describe('LineCard', () => {
  it('shows items as "n × name", area, unit price and subtotal of a valid line', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: measured({ quantityText: '2' }) } })
    const text = wrapper.text()
    expect(text).toContain('Janela Padrão')
    expect(text).toContain('1 × Vidro A')
    expect(text).toContain('R$ 180,00 / m²')
    expect(text).toContain('1 × Kit de instalação padrão')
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

    const typed = await mountSuspended(LineCard, { props: { line: withDraftMeasures(padrao({ quantityText: '0' }), '1,234', '') } })
    expect(typed.text()).toContain(MEASURE_MESSAGES.format)
    expect(typed.text()).toContain(QUANTITY_MESSAGES.invalid)
  })

  it('the + button turns an invalid product quantity into 1', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: padrao({ quantityText: 'abc' }) } })
    await wrapper.get('button[aria-label="Aumentar quantidade deste produto"]').trigger('click')
    expect(lastLine(wrapper).quantityText).toBe('1')
  })

  it('changes the product quantity with the buttons, within 1 to 999', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: padrao() } })
    expect(wrapper.get('button[aria-label="Diminuir quantidade deste produto"]').attributes('disabled')).toBeDefined()
    await wrapper.get('button[aria-label="Aumentar quantidade deste produto"]').trigger('click')
    expect(lastLine(wrapper).quantityText).toBe('2')

    const max = await mountSuspended(LineCard, { props: { line: padrao({ quantityText: '999' }) } })
    expect(max.get('button[aria-label="Aumentar quantidade deste produto"]').attributes('disabled')).toBeDefined()
    await max.get('button[aria-label="Diminuir quantidade deste produto"]').trigger('click')
    expect(lastLine(max).quantityText).toBe('998')
  })

  it('changes an item quantity, also of a per-m² item, and prices every piece', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: measured() } })
    await wrapper.get('button[aria-label="Aumentar quantidade de Vidro A"]').trigger('click')
    const line = lastLine(wrapper)
    expect(line.items[0]!.quantityText).toBe('2')

    const twoPanes = await mountSuspended(LineCard, { props: { line } })
    expect(twoPanes.text()).toContain('2 × Vidro A')
    // 2 × 1,20 m² × R$ 180,00 + R$ 77,00 kit
    expect(twoPanes.get('[data-testid="unit-price"]').text()).toContain('R$ 509,00')
  })

  it('emits measurements typed into an item', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: padrao() } })
    await wrapper.get('input[name="width-0"]').setValue('1,5')
    expect(lastLine(wrapper).items[0]!.widthText).toBe('1,5')
  })

  it('asks only the length of a per-metre item and prices it', async () => {
    const empty = await mountSuspended(LineCard, { props: { line: profileLine() } })
    expect(empty.find('input[name="width-0"]').exists()).toBe(false)
    expect(empty.find('input[name="length-0"]').exists()).toBe(true)
    expect(empty.get('[data-testid="subtotal"]').text()).toContain('—')

    const typed = await mountSuspended(LineCard, { props: { line: profileLine('2,40') } })
    expect(typed.text()).toContain('R$ 25,00 / m')
    // 2 × 2,40 m × R$ 25,00 + 4 × R$ 28,00
    expect(typed.get('[data-testid="subtotal"]').text()).toContain('R$ 232,00')
  })

  it('has no measurements for lines without measured items', async () => {
    const wrapper = await mountSuspended(LineCard, { props: { line: unitOnlyLine({ quantityText: '3' }) } })
    expect(wrapper.find('input[name="width-0"]').exists()).toBe(false)
    expect(wrapper.find('input[name="length-0"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('4 × Roldanas')
    expect(wrapper.get('[data-testid="subtotal"]').text()).toContain('R$ 336,00')
  })

  it('explains a fixed price and ignores measurements for it', async () => {
    const line = withDraftMeasures(padrao({ fixedPriceCents: 150000 }), '3,00', '3,00')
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
