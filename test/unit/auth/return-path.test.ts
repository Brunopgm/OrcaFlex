import { describe, expect, it } from 'vitest'
import { DEFAULT_PATH, safeReturnPath } from '~/utils/return-path'

describe('safeReturnPath', () => {
  it.each([
    ['/orcamentos', '/orcamentos'],
    ['/cadastros', '/cadastros'],
    ['/cadastros?aba=modelos#x', '/cadastros?aba=modelos#x']
  ])('keeps the in-app path %s', (value, expected) => {
    expect(safeReturnPath(value)).toBe(expected)
  })

  it.each([
    undefined, null, '', 42, ['/cadastros'], 'cadastros', '//evil.example.com', '/\\evil.example.com',
    'https://evil.example.com', 'javascript:alert(1)', '/login', '/login?redirect=/cadastros', ' /cadastros',
    '/\tevil', `/${'a'.repeat(3000)}`
  ])('falls back to the home page for %j', (value) => {
    expect(safeReturnPath(value)).toBe(DEFAULT_PATH)
  })
})
