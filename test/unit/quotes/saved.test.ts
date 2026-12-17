import { describe, expect, it } from 'vitest'
import { draftFromQuote, filterQuotes, isUnchanged, sortNewestFirst } from '#shared/quotes/saved'
import { quoteFromDraft } from '#shared/quotes/validation'
import type { Quote, QuoteLine } from '#shared/quotes/types'
import { padraoLine, quoteInput } from './fixtures'

/** Fictitious customers only. */
function quote(number: number, name: string, phone: string, overrides: Partial<Quote> = {}): Quote {
  return {
    id: `quote-${number}`,
    number,
    createdAt: '2026-12-12T13:00:00.000Z',
    customer: { name, phone },
    lines: [padraoLine()],
    totalCents: 58600,
    revision: 1,
    ...overrides
  }
}

const quotes = [
  quote(1, 'Ana Pereira', '1130000001'),
  quote(3, 'Maria Souza', '11900000001'),
  quote(2, 'Carlos Lima', '11900000002')
]

const numbers = (list: Quote[]) => list.map(entry => entry.number)

describe('sortNewestFirst', () => {
  it('puts the highest number first without changing the list', () => {
    expect(numbers(sortNewestFirst(quotes))).toEqual([3, 2, 1])
    expect(numbers(quotes)).toEqual([1, 3, 2])
  })
})

describe('filterQuotes', () => {
  it('returns every quote for an empty or blank filter', () => {
    expect(numbers(filterQuotes(quotes, ''))).toEqual([1, 3, 2])
    expect(numbers(filterQuotes(quotes, '   '))).toEqual([1, 3, 2])
  })

  it('matches the name ignoring case and accents', () => {
    expect(numbers(filterQuotes(quotes, 'maria'))).toEqual([3])
    expect(numbers(filterQuotes(quotes, 'MÁRIA'))).toEqual([3])
    expect(numbers(filterQuotes(quotes, ' lima '))).toEqual([2])
    expect(numbers(filterQuotes([quote(4, 'José Ângelo', '11900000004')], 'jose angelo'))).toEqual([4])
  })

  it('matches the phone digits ignoring spaces, dashes and brackets', () => {
    expect(numbers(filterQuotes(quotes, '90000-0002'))).toEqual([2])
    expect(numbers(filterQuotes(quotes, '(11) 9000'))).toEqual([3, 2])
    expect(numbers(filterQuotes(quotes, '11 90000 0001'))).toEqual([3])
    expect(numbers(filterQuotes(quotes, '3000'))).toEqual([1])
  })

  it('also finds a phone typed with the country code 55', () => {
    expect(numbers(filterQuotes(quotes, '+55 11 90000-0001'))).toEqual([3])
    expect(numbers(filterQuotes(quotes, '5511900000002'))).toEqual([2])
    expect(numbers(filterQuotes(quotes, '+55 (11) 3000'))).toEqual([1])
    // Without "+" and shorter than a full number, 55 is just digits of the phone.
    expect(filterQuotes(quotes, '55119')).toEqual([])
  })

  it('searches the name when the text has anything besides digits', () => {
    expect(filterQuotes(quotes, 'Maria 1')).toEqual([])
    expect(numbers(filterQuotes([quote(5, 'Loja 2', '11900000005')], 'loja 2'))).toEqual([5])
  })

  it('returns nothing when nothing matches', () => {
    expect(filterQuotes(quotes, 'Pedro')).toEqual([])
    expect(filterQuotes(quotes, '99999')).toEqual([])
  })
})

describe('draftFromQuote', () => {
  it('shows the stored values as on the simulation screen', () => {
    const kit: QuoteLine = {
      id: 'line-2',
      origin: { kind: 'custom' },
      name: 'Kit avulso',
      items: [{ itemId: 'item-puxador', name: 'Puxador', pricingUnit: 'perUnit', priceCents: 1800, quantity: 1 }],
      quantity: 3
    }
    const draft = draftFromQuote(quote(3, 'Maria Souza', '11900000001', {
      customer: { name: 'Maria Souza', phone: '11900000001', email: 'maria@exemplo.com' },
      lines: [padraoLine(), kit]
    }))

    expect(draft.customer).toEqual({ name: 'Maria Souza', phone: '(11) 90000-0001', email: 'maria@exemplo.com' })
    expect(draft.lines[0]).toMatchObject({ id: 'line-1', quantityText: '2' })
    expect(draft.lines[0]!.items[0]).toMatchObject({ name: 'Vidro A', quantityText: '1', widthText: '1,00', lengthText: '1,20' })
    expect(draft.lines[1]).toMatchObject({ id: 'line-2', quantityText: '3' })
    expect(draft.lines[1]!.items[0]).toMatchObject({ quantityText: '1', widthText: '', lengthText: '' })
  })

  it('gives back the same quote input when nothing is changed', () => {
    const stored = quote(3, 'Maria Souza', '11900000001')
    const result = quoteFromDraft(draftFromQuote(stored))
    expect(result).toEqual({ ok: true, input: quoteInput(), totalCents: 58600 })
  })

  it('does not share objects with the stored quote', () => {
    const stored = quote(3, 'Maria Souza', '11900000001')
    const draft = draftFromQuote(stored)
    draft.lines[0]!.items[0]!.priceCents = 1
    draft.lines[0]!.name = 'Outro'
    expect(stored.lines[0]!.items[0]!.priceCents).not.toBe(1)
    expect(stored.lines[0]!.name).toBe('Janela Padrão')
  })
})

describe('isUnchanged', () => {
  const stored = () => quote(3, 'Maria Souza', '11900000001', { customer: { name: 'Maria Souza', phone: '11900000001', email: 'maria@exemplo.com' } })

  it('is true when the edit gives back what is stored, whatever the key order', () => {
    const result = quoteFromDraft(draftFromQuote(stored()))
    if (!result.ok) throw new Error('invalid')
    expect(isUnchanged(result.input, stored())).toBe(true)

    const [line] = stored().lines
    const reordered = Object.fromEntries(Object.entries(line!).reverse()) as unknown as QuoteLine
    expect(isUnchanged({ customer: { email: 'maria@exemplo.com', phone: '11900000001', name: 'Maria Souza' }, lines: [reordered] }, stored())).toBe(true)
  })

  it('is false when the customer, a line or the line order changed', () => {
    const base = stored()
    expect(isUnchanged({ customer: { name: 'Maria S. Souza', phone: '11900000001', email: 'maria@exemplo.com' }, lines: base.lines }, base)).toBe(false)
    expect(isUnchanged({ customer: { name: 'Maria Souza', phone: '11900000001' }, lines: base.lines }, base)).toBe(false)
    expect(isUnchanged({ customer: base.customer, lines: [{ ...padraoLine(), quantity: 3 }] }, base)).toBe(false)
    expect(isUnchanged({ customer: base.customer, lines: [padraoLine('line-2'), padraoLine()] }, { ...base, lines: [padraoLine(), padraoLine('line-2')] })).toBe(false)
  })
})
