import { beforeEach, describe, expect, it } from 'vitest'
import { createLocalDraftStore, DRAFT_BACKUP_KEY, DRAFT_KEY } from '~/data/draft-store'
import { emptyDraft } from '#shared/quotes/parse'
import { FakeStorage } from '../../support/fake-storage'
import { draftWithLine } from '../quotes/fixtures'

let storage: FakeStorage

beforeEach(() => {
  storage = new FakeStorage()
})

describe('draft store', () => {
  it('starts empty and round-trips half-typed values', async () => {
    const store = createLocalDraftStore({ storage })
    expect(await store.load()).toEqual({ status: 'empty', draft: emptyDraft() })
    expect(await store.save(draftWithLine())).toBe('ok')
    expect(await createLocalDraftStore({ storage }).load()).toEqual({ status: 'ok', draft: draftWithLine() })
  })

  it('never writes over a draft saved by a newer app version', async () => {
    const raw = JSON.stringify({ version: 2, data: { from: 'a newer app' } })
    storage.values.set(DRAFT_KEY, raw)
    const store = createLocalDraftStore({ storage })
    expect(await store.load()).toEqual({ status: 'newerVersion', draft: emptyDraft() })
    expect(await store.save(draftWithLine())).toBe('savingDisabled')
    expect(await store.clear()).toBe('savingDisabled')
    expect(storage.values.get(DRAFT_KEY)).toBe(raw)
  })

  it('erases the draft and its backup on sign-out, even when saving is off', async () => {
    storage.values.set(DRAFT_KEY, JSON.stringify({ version: 2, data: { from: 'a newer app' } }))
    storage.values.set(DRAFT_BACKUP_KEY, '{"customer":{"name":"Maria Souza"}}')
    storage.values.set('orcaflex.other', 'untouched')
    const store = createLocalDraftStore({ storage })
    await store.load()
    expect(await store.erase()).toBe(true)
    expect(storage.values.has(DRAFT_KEY)).toBe(false)
    expect(storage.values.has(DRAFT_BACKUP_KEY)).toBe(false)
    expect(storage.values.get('orcaflex.other')).toBe('untouched')
  })

  it('reports an erase that blocked storage refused', async () => {
    const blocked = { getItem: () => null, setItem: () => {}, removeItem: () => { throw new Error('blocked') } }
    expect(await createLocalDraftStore({ storage: blocked }).erase()).toBe(false)
  })

  it('clears the draft', async () => {
    const store = createLocalDraftStore({ storage })
    await store.save(draftWithLine())
    expect(await store.clear()).toBe('ok')
    expect((await store.load()).draft).toEqual(emptyDraft())
  })

  it('backs up an unreadable draft on load and resets only the draft key', async () => {
    storage.values.set(DRAFT_KEY, '{broken')
    storage.values.set('orcaflex.quotes', 'untouched')
    expect(await createLocalDraftStore({ storage }).load()).toEqual({ status: 'reset', draft: emptyDraft() })
    expect(storage.values.get(DRAFT_BACKUP_KEY)).toBe('{broken')
    expect(storage.values.get('orcaflex.quotes')).toBe('untouched')
  })

  it('backs up a draft that became unreadable before writing over it', async () => {
    const store = createLocalDraftStore({ storage })
    await store.load()
    storage.values.set(DRAFT_KEY, '{broken')
    expect(await store.save(draftWithLine())).toBe('reset')
    expect(storage.values.get(DRAFT_BACKUP_KEY)).toBe('{broken')
    expect((await store.load()).draft).toEqual(draftWithLine())
  })

  it('never writes once saving is disabled', async () => {
    storage.values.set(DRAFT_KEY, '{broken')
    storage.failingKeys.add(DRAFT_BACKUP_KEY)
    const store = createLocalDraftStore({ storage })
    expect((await store.load()).status).toBe('savingDisabled')
    expect(await store.save(draftWithLine())).toBe('savingDisabled')
    expect(await store.clear()).toBe('savingDisabled')
    expect(storage.values.get(DRAFT_KEY)).toBe('{broken')
  })

  it('reports a failed write', async () => {
    const store = createLocalDraftStore({ storage })
    await store.load()
    storage.failAllWrites = true
    expect(await store.save(draftWithLine())).toBe('saveFailed')
  })
})
