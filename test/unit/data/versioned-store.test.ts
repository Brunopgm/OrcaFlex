import { beforeEach, describe, expect, it } from 'vitest'
import { readVersioned, writeVersioned } from '~/data/versioned-store'
import type { VersionedSchema } from '~/data/versioned-store'
import { FakeStorage } from '../../support/fake-storage'

interface Notes { notes: string[] }

/** Version 1 stored `{ text }`; version 2 stores `{ notes }`. */
const schema: VersionedSchema<Notes> = {
  key: 'test.notes',
  backupKey: 'test.notes.backup',
  version: 2,
  initial: () => ({ notes: ['sample'] }),
  parse(data, version) {
    if (version === 1 && isRecord(data) && typeof data.text === 'string') return { notes: [data.text] }
    if (version === 2 && isRecord(data) && Array.isArray(data.notes) && data.notes.every(n => typeof n === 'string')) {
      return { notes: data.notes as string[] }
    }
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

const stored = (version: number, data: unknown) => JSON.stringify({ version, data })

describe('readVersioned', () => {
  let storage: FakeStorage
  beforeEach(() => {
    storage = new FakeStorage()
  })

  it('returns the initial value and writes it when nothing is stored', () => {
    expect(readVersioned(storage, schema)).toEqual({ status: 'empty', value: { notes: ['sample'] } })
    expect(storage.values.get('test.notes')).toBe(stored(2, { notes: ['sample'] }))
  })

  it('reads the current version', () => {
    storage.values.set('test.notes', stored(2, { notes: ['a', 'b'] }))
    expect(readVersioned(storage, schema)).toEqual({ status: 'ok', value: { notes: ['a', 'b'] } })
  })

  it('converts an older known version', () => {
    storage.values.set('test.notes', stored(1, { text: 'old' }))
    expect(readVersioned(storage, schema)).toEqual({ status: 'ok', value: { notes: ['old'] } })
  })

  it.each([
    ['corrupted JSON', '{not json'],
    ['a missing envelope', JSON.stringify({ notes: [] })],
    ['version 0', stored(0, { notes: [] })],
    ['a wrong shape', stored(2, { notes: [1, 2] })]
  ])('backs up and resets %s', (_label, raw) => {
    storage.values.set('test.notes', raw)

    expect(readVersioned(storage, schema)).toEqual({ status: 'reset', value: { notes: ['sample'] } })
    expect(storage.values.get('test.notes.backup')).toBe(raw)
    expect(storage.values.get('test.notes')).toBe(stored(2, { notes: ['sample'] }))
  })

  it('leaves data from a newer app version untouched and asks to keep saving off', () => {
    const raw = stored(3, { notes: ['from the future'] })
    storage.values.set('test.notes', raw)

    expect(readVersioned(storage, schema)).toEqual({ status: 'newerVersion', value: { notes: ['sample'] } })
    expect(storage.values.get('test.notes')).toBe(raw)
    expect(storage.values.has('test.notes.backup')).toBe(false)
  })

  it('keeps only one backup: a newer one replaces the older', () => {
    storage.values.set('test.notes.backup', 'older backup')
    storage.values.set('test.notes', 'broken')
    readVersioned(storage, schema)
    expect(storage.values.get('test.notes.backup')).toBe('broken')
  })

  it('disables saving and never touches the original when the backup cannot be written', () => {
    storage.values.set('test.notes', 'broken')
    storage.failingKeys.add('test.notes.backup')

    expect(readVersioned(storage, schema)).toEqual({ status: 'savingDisabled', value: { notes: ['sample'] } })
    expect(storage.values.get('test.notes')).toBe('broken')
  })

  it('disables saving when storage cannot be read at all', () => {
    storage.failReads = true
    expect(readVersioned(storage, schema)).toEqual({ status: 'savingDisabled', value: { notes: ['sample'] } })
  })

  it('still reports empty when the first-use value cannot be written', () => {
    storage.failAllWrites = true
    expect(readVersioned(storage, schema)).toEqual({ status: 'empty', value: { notes: ['sample'] } })
  })
})

describe('writeVersioned', () => {
  it('writes the value with the current version', () => {
    const storage = new FakeStorage()
    expect(writeVersioned(storage, schema, { notes: ['x'] })).toBe(true)
    expect(storage.values.get('test.notes')).toBe(stored(2, { notes: ['x'] }))
  })

  it('reports a failed write', () => {
    const storage = new FakeStorage()
    storage.failAllWrites = true
    expect(writeVersioned(storage, schema, { notes: ['x'] })).toBe(false)
  })
})
