import { describe, expect, it } from 'vitest'
import { emptyDraft, parseDraft, parseQuotes } from '#shared/quotes/parse'
import type { Quote } from '#shared/quotes/types'
import { draftWithLine, padraoLine } from './fixtures'

const quote = (overrides: Partial<Quote> = {}): Quote => ({
  id: 'q1',
  number: 1,
  createdAt: '2026-12-12T15:00:00.000Z',
  customer: { name: 'Maria Souza', phone: '11900000001' },
  lines: [padraoLine()],
  totalCents: 58600,
  revision: 1,
  ...overrides
})

describe('parseQuotes', () => {
  it('accepts valid quotes and drops unknown fields', () => {
    expect(parseQuotes({ quotes: [quote()] })).toEqual([quote()])
    expect(parseQuotes({ quotes: [{ ...quote(), html: '<b>' }], extra: 1 })).toEqual([quote()])
    expect(parseQuotes({ quotes: [] })).toEqual([])
  })

  it('keeps an optional email', () => {
    const withEmail = quote({ customer: { name: 'Maria', phone: '11900000001', email: 'maria@exemplo.com' } })
    expect(parseQuotes({ quotes: [withEmail] })).toEqual([withEmail])
  })

  it('keeps the creator, normalising the email (ADR 0008)', () => {
    const withCreator = quote({ createdBy: { email: 'bia@example.com', name: 'Bia Teste' } })
    expect(parseQuotes({ quotes: [withCreator] })).toEqual([withCreator])
    expect(parseQuotes({ quotes: [quote({ createdBy: { email: ' Bia@Example.com ' } })] })![0]!.createdBy).toEqual({ email: 'bia@example.com' })
  })

  it.each([
    ['not an object', null],
    ['a creator without an email', { quotes: [quote({ createdBy: { name: 'Bia' } as never })] }],
    ['a creator with a bad email', { quotes: [quote({ createdBy: { email: 'bia' } })] }],
    ['missing list', {}],
    ['a stored total that does not match the lines', { quotes: [quote({ totalCents: 1 })] }],
    ['number 0', { quotes: [quote({ number: 0 })] }],
    ['repeated numbers', { quotes: [quote(), quote({ id: 'q2' })] }],
    ['repeated ids', { quotes: [quote(), quote({ number: 2 })] }],
    ['a bad date', { quotes: [quote({ createdAt: 'ontem' })] }],
    ['a formatted phone', { quotes: [quote({ customer: { name: 'Maria', phone: '(11) 90000-0001' } })] }],
    ['a line without measurements', { quotes: [quote({ lines: [{ ...padraoLine(), widthCm: undefined }] })] }],
    ['revision 0', { quotes: [quote({ revision: 0 })] }]
  ])('rejects %s', (_label, data) => {
    expect(parseQuotes(data)).toBeNull()
  })
})

describe('parseDraft', () => {
  it('accepts a draft with half-typed values', () => {
    expect(parseDraft(draftWithLine())).toEqual(draftWithLine())
    expect(parseDraft(emptyDraft())).toEqual({ customer: { name: '', phone: '', email: '' }, lines: [] })
  })

  it.each([
    ['not an object', 'x'],
    ['missing customer', { lines: [] }],
    ['a number as a name', { customer: { name: 1, phone: '', email: '' }, lines: [] }],
    ['a line without items', { ...draftWithLine(), lines: [{ ...draftWithLine().lines[0]!, items: [] }] }],
    ['a negative snapshot price', {
      ...draftWithLine(),
      lines: [{ ...draftWithLine().lines[0]!, items: [{ ...draftWithLine().lines[0]!.items[0]!, priceCents: -1 }] }]
    }],
    ['an unknown origin', { ...draftWithLine(), lines: [{ ...draftWithLine().lines[0]!, origin: { kind: 'x' } }] }]
  ])('rejects %s', (_label, data) => {
    expect(parseDraft(data)).toBeNull()
  })
})
