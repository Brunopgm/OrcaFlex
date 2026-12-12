import { describe, expect, it } from 'vitest'
import { isNameTaken, normalizeName } from '#shared/catalog/names'

describe('normalizeName', () => {
  it('ignores case, accents and surrounding spaces', () => {
    expect(normalizeName('  Fechadura/Trincô ')).toBe('fechadura/trinco')
    expect(normalizeName('Vidro A')).toBe(normalizeName(' vídro a '))
  })
})

describe('isNameTaken', () => {
  const entries = [
    { id: 'a', name: 'Vidro A' },
    { id: 'b', name: 'Janela Padrão' }
  ]

  it('finds a name that differs only in case, accents or spaces', () => {
    expect(isNameTaken(' vídro a', entries)).toBe(true)
    expect(isNameTaken('JANELA PADRAO', entries)).toBe(true)
  })

  it('accepts a new name', () => {
    expect(isNameTaken('Vidro B', entries)).toBe(false)
  })

  it('ignores the entry being edited', () => {
    expect(isNameTaken('vidro a', entries, 'a')).toBe(false)
    expect(isNameTaken('vidro a', entries, 'b')).toBe(true)
  })
})
