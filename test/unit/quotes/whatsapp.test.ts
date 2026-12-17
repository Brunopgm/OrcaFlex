import { describe, expect, it } from 'vitest'
import { formatDateBR, whatsappLink, whatsappText } from '#shared/quotes/whatsapp'
import type { Quote } from '#shared/quotes/types'

const vidroA = { itemId: 'item-vidro-a', name: 'Vidro A', pricingUnit: 'perSquareMeter' as const, priceCents: 18000, quantity: 1 }
const unit = (priceCents: number) => ({ itemId: `i${priceCents}`, name: 'Kit', pricingUnit: 'perUnit' as const, priceCents, quantity: 1 })

const quote: Quote = {
  id: 'q',
  number: 4,
  createdAt: '2026-12-12T15:00:00.000Z',
  customer: { name: 'Maria Souza', phone: '11900000001' },
  lines: [
    { id: 'a', origin: { kind: 'model', modelId: 'model-padrao' }, name: 'Janela Padrão', items: [{ ...vidroA, widthCm: 100, lengthCm: 120 }, unit(4500), unit(3200)], quantity: 2 },
    { id: 'b', origin: { kind: 'model', modelId: 'model-versolik' }, name: 'Janela Versolik', items: [{ ...vidroA, widthCm: 120, lengthCm: 150 }, unit(8500), unit(3200)], quantity: 1 },
    { id: 'c', origin: { kind: 'custom' }, name: 'Kit avulso', items: [unit(1800)], quantity: 3 }
  ],
  totalCents: 108100,
  revision: 1
}

describe('whatsappText', () => {
  it('matches the spec format', () => {
    expect(whatsappText(quote)).toBe([
      'Olá, Maria Souza! Segue o seu orçamento nº 4 (12/12/2026):',
      '2 × Janela Padrão: R$ 586,00',
      '   1 × Vidro A 1,00 × 1,20 m',
      '1 × Janela Versolik: R$ 441,00',
      '   1 × Vidro A 1,20 × 1,50 m',
      '3 × Kit avulso: R$ 54,00',
      'Total: R$ 1.081,00'
    ].join('\n'))
  })

  it('lists per-metre items with their length', () => {
    const perfil = { itemId: 'item-perfil', name: 'Perfil de alumínio', pricingUnit: 'perMeter' as const, priceCents: 2500, quantity: 2, lengthCm: 240 }
    const withProfile: Quote = { ...quote, lines: [{ id: 'p', origin: { kind: 'custom' }, name: 'Moldura', items: [perfil], quantity: 1 }], totalCents: 12000 }
    expect(whatsappText(withProfile).split('\n').slice(1, 3)).toEqual(['1 × Moldura: R$ 120,00', '   2 × Perfil de alumínio 2,40 m'])
  })
})

describe('whatsappLink', () => {
  it('adds +55 and encodes the text', () => {
    const link = whatsappLink(quote)
    expect(link.startsWith('https://wa.me/5511900000001?text=')).toBe(true)
    expect(decodeURIComponent(link.split('?text=')[1]!)).toBe(whatsappText(quote))
    expect(link).not.toMatch(/[\s×ç]/)
  })
})

describe('formatDateBR', () => {
  it('shows day/month/year', () => {
    expect(formatDateBR(new Date(2026, 11, 12, 10, 0))).toBe('12/12/2026')
    expect(formatDateBR(new Date(2026, 0, 5, 23, 59))).toBe('05/01/2026')
  })
})
