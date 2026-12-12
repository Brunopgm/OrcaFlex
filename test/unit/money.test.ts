import { describe, expect, it } from 'vitest'
import { formatBRL, MAX_CENTS, parseBRL } from '#shared/money'

describe('parseBRL', () => {
  it.each([
    ['180', 18000],
    ['180,00', 18000],
    ['180,5', 18050],
    ['0', 0],
    ['0,99', 99],
    ['1.027,50', 102750],
    ['R$ 1.027,50', 102750],
    ['  45,00  ', 4500],
    ['1000000,00', MAX_CENTS]
  ])('reads %j as %i cents', (text, cents) => {
    expect(parseBRL(text)).toBe(cents)
  })

  it.each([
    [''],
    ['   '],
    ['abc'],
    ['-1'],
    ['-0,50'],
    ['1,234'],
    ['1,2,3'],
    ['12.34'],
    ['1.00,00'],
    ['1000000,01'],
    ['99999999999999999999']
  ])('rejects %j', (text) => {
    expect(parseBRL(text)).toBeNull()
  })
})

describe('formatBRL', () => {
  it.each([
    [0, 'R$ 0,00'],
    [99, 'R$ 0,99'],
    [18000, 'R$ 180,00'],
    [102750, 'R$ 1.027,50'],
    [MAX_CENTS, 'R$ 1.000.000,00']
  ])('formats %i cents as %j', (cents, text) => {
    expect(formatBRL(cents)).toBe(text)
  })
})
