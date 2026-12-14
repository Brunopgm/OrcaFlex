import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createLocalQuoteRepository, QUOTES_BACKUP_KEY, QUOTES_KEY } from '~/data/local-quote-repository'
import { CATALOG_KEY } from '~/data/local-catalog-repository'
import { CUSTOMER_MESSAGES, QUOTE_MESSAGES } from '#shared/quotes/validation'
import type { Quote } from '#shared/quotes/types'
import { FakeStorage } from '../../support/fake-storage'
import { padraoLine, quoteInput } from '../quotes/fixtures'

let storage: FakeStorage
let events: EventTarget
let ids: number

const NOW = new Date('2026-12-12T15:00:00.000Z')

function repo() {
  return createLocalQuoteRepository({ storage, events, newId: () => `q-${++ids}`, now: () => NOW })
}

function stored(): Quote[] {
  return JSON.parse(storage.values.get(QUOTES_KEY)!).data.quotes
}

function saveInAnotherTab(quotes: Quote[]) {
  storage.values.set(QUOTES_KEY, JSON.stringify({ version: 1, data: { quotes } }))
}

beforeEach(() => {
  storage = new FakeStorage()
  events = new EventTarget()
  ids = 0
})

describe('load', () => {
  it('never writes over quotes saved by a newer app version', async () => {
    const raw = JSON.stringify({ version: 2, data: { from: 'a newer app' } })
    storage.values.set(QUOTES_KEY, raw)
    const repository = repo()
    expect(await repository.load()).toEqual({ status: 'newerVersion', quotes: [] })
    expect(await repository.saveQuote(quoteInput())).toEqual({ ok: false, reason: 'savingDisabled' })
    expect(storage.values.get(QUOTES_KEY)).toBe(raw)
    expect(storage.values.has(QUOTES_BACKUP_KEY)).toBe(false)
  })

  it('starts with an empty list', async () => {
    expect(await repo().load()).toEqual({ status: 'empty', quotes: [] })
  })

  it('backs up unreadable quotes, resets only the quotes key', async () => {
    storage.values.set(QUOTES_KEY, '{broken')
    storage.values.set(CATALOG_KEY, 'catalog untouched')

    expect(await repo().load()).toEqual({ status: 'reset', quotes: [] })
    expect(storage.values.get(QUOTES_BACKUP_KEY)).toBe('{broken')
    expect(storage.values.get(CATALOG_KEY)).toBe('catalog untouched')
  })

  it('disables saving when the backup cannot be written', async () => {
    storage.values.set(QUOTES_KEY, '{broken')
    storage.failingKeys.add(QUOTES_BACKUP_KEY)
    const repository = repo()

    expect((await repository.load()).status).toBe('savingDisabled')
    expect(await repository.saveQuote(quoteInput())).toEqual({ ok: false, reason: 'savingDisabled' })
    expect(storage.values.get(QUOTES_KEY)).toBe('{broken')
  })
})

describe('saveQuote (create)', () => {
  it('numbers quotes from 1, sets the date and computes the total itself', async () => {
    const repository = repo()
    await repository.load()
    const result = await repository.saveQuote(quoteInput())

    expect(result).toEqual({
      ok: true,
      value: {
        id: 'q-1',
        number: 1,
        createdAt: '2026-12-12T15:00:00.000Z',
        customer: { name: 'Maria Souza', phone: '11900000001' },
        lines: [padraoLine()],
        totalCents: 58600,
        revision: 1
      }
    })
    expect(stored()).toEqual([result.ok && result.value])
  })

  it('ignores a total or extra fields sent by the screen', async () => {
    const repository = repo()
    await repository.load()
    const input = { ...quoteInput(), totalCents: 1, number: 99 } as never
    const result = await repository.saveQuote(input)
    expect(result.ok && [result.value.totalCents, result.value.number]).toEqual([58600, 1])
  })

  it('takes the next number from the latest stored data', async () => {
    const repository = repo()
    await repository.load()
    await repository.saveQuote(quoteInput())
    saveInAnotherTab([...stored(), { ...stored()[0]!, id: 'other', number: 2 }])

    const result = await repository.saveQuote(quoteInput())
    expect(result.ok && result.value.number).toBe(3)
    expect(stored().map(quote => quote.number)).toEqual([1, 2, 3])
  })

  it('returns field errors for invalid input', async () => {
    const repository = repo()
    await repository.load()
    expect(await repository.saveQuote(quoteInput({ customer: { name: ' ', phone: '123' }, lines: [] }))).toEqual({
      ok: false,
      reason: 'invalid',
      errors: { name: CUSTOMER_MESSAGES.nameRequired, phone: CUSTOMER_MESSAGES.phoneInvalid, lines: QUOTE_MESSAGES.linesRequired }
    })
    expect(stored()).toEqual([])
  })

  it('reports a failed write', async () => {
    const repository = repo()
    await repository.load()
    storage.failAllWrites = true
    expect(await repository.saveQuote(quoteInput())).toEqual({ ok: false, reason: 'saveFailed' })
  })

  it('refuses to save on top of data that became unreadable, after backing it up', async () => {
    const repository = repo()
    await repository.load()
    storage.values.set(QUOTES_KEY, '{broken')
    expect(await repository.saveQuote(quoteInput())).toEqual({ ok: false, reason: 'dataReset' })
    expect(storage.values.get(QUOTES_BACKUP_KEY)).toBe('{broken')
    expect(stored()).toEqual([])
  })
})

describe('saveQuote (update)', () => {
  it('keeps the id, number and date, replaces the content and increases the revision', async () => {
    const repository = repo()
    await repository.load()
    await repository.saveQuote(quoteInput())

    const result = await repository.saveQuote(
      quoteInput({ customer: { name: 'Maria S.', phone: '11900000001', email: 'maria@exemplo.com' }, lines: [{ ...padraoLine(), quantity: 1 }] }),
      { id: 'q-1', revision: 1 }
    )
    expect(result).toMatchObject({
      ok: true,
      value: { id: 'q-1', number: 1, createdAt: '2026-12-12T15:00:00.000Z', customer: { name: 'Maria S.', email: 'maria@exemplo.com' }, totalCents: 29300, revision: 2 }
    })
  })

  it('refuses a stale update and an update of a missing quote', async () => {
    const repository = repo()
    await repository.load()
    await repository.saveQuote(quoteInput())
    saveInAnotherTab([{ ...stored()[0]!, revision: 2 }])

    expect(await repository.saveQuote(quoteInput(), { id: 'q-1', revision: 1 })).toEqual({ ok: false, reason: 'conflict' })
    expect(await repository.saveQuote(quoteInput(), { id: 'nope', revision: 1 })).toEqual({ ok: false, reason: 'notFound' })
  })
})

describe('onExternalChange', () => {
  it('listens only to the quotes key', () => {
    const callback = vi.fn()
    const stop = repo().onExternalChange(callback)
    events.dispatchEvent(Object.assign(new Event('storage'), { key: CATALOG_KEY }))
    events.dispatchEvent(Object.assign(new Event('storage'), { key: QUOTES_KEY }))
    stop()
    events.dispatchEvent(Object.assign(new Event('storage'), { key: QUOTES_KEY }))
    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('tells an update, a reset (backup written) and a cleared storage apart', () => {
    const callback = vi.fn()
    repo().onExternalChange(callback)

    events.dispatchEvent(Object.assign(new Event('storage'), { key: QUOTES_KEY }))
    events.dispatchEvent(Object.assign(new Event('storage'), { key: QUOTES_BACKUP_KEY }))
    events.dispatchEvent(Object.assign(new Event('storage'), { key: null }))

    expect(callback.mock.calls).toEqual([['updated'], ['reset'], ['cleared']])
  })
})
