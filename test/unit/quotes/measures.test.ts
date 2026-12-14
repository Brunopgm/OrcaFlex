import { describe, expect, it } from 'vitest'
import { areaLabel, formatMeters, MEASURE_MESSAGES, parseMeasure, parseQuantity, QUANTITY_MESSAGES } from '#shared/quotes/measures'

describe('parseMeasure', () => {
  it.each([
    ['1,20', 120],
    [' 1,2 ', 120],
    ['1', 100],
    ['0,01', 1],
    ['10,00', 1000],
    ['2,05', 205]
  ])('reads %s as %i cm', (text, cm) => {
    expect(parseMeasure(text)).toEqual({ ok: true, cm })
  })

  it('asks for a value when empty', () => {
    expect(parseMeasure('  ')).toEqual({ ok: false, error: MEASURE_MESSAGES.required })
  })

  it.each(['abc', '-1', '1,234', '1.000', '1.20', '1,', ',5', '1 20'])('refuses the format %s', (text) => {
    expect(parseMeasure(text)).toEqual({ ok: false, error: MEASURE_MESSAGES.format })
  })

  it.each(['0', '0,00', '10,01', '25'])('refuses %s as out of range', (text) => {
    expect(parseMeasure(text)).toEqual({ ok: false, error: MEASURE_MESSAGES.range })
  })

  it('has pt-BR messages', () => {
    expect(MEASURE_MESSAGES).toEqual({
      required: 'Informe a medida.',
      format: 'Informe em metros, com até 2 casas decimais (ex.: 1,20).',
      range: 'A medida deve ficar entre 0,01 m e 10,00 m.'
    })
  })
})

describe('formatMeters and areaLabel', () => {
  it('formats centimetres as metres with a decimal comma', () => {
    expect(formatMeters(120)).toBe('1,20')
    expect(formatMeters(5)).toBe('0,05')
    expect(formatMeters(1000)).toBe('10,00')
  })

  it('shows the area in m² with 2 decimals, rounded half up', () => {
    expect(areaLabel(100, 120)).toBe('1,20 m²')
    expect(areaLabel(101, 101)).toBe('1,02 m²')
    expect(areaLabel(50, 1)).toBe('0,01 m²')
    expect(areaLabel(1000, 1000)).toBe('100,00 m²')
  })
})

describe('parseQuantity', () => {
  it.each([['1', 1], [' 12 ', 12], ['999', 999]])('reads %s', (text, value) => {
    expect(parseQuantity(text)).toEqual({ ok: true, value })
  })

  it('asks for a value when empty', () => {
    expect(parseQuantity('')).toEqual({ ok: false, error: QUANTITY_MESSAGES.required })
  })

  it.each(['0', '1000', '1,5', '-2', 'dois', '1e3'])('refuses %s', (text) => {
    expect(parseQuantity(text)).toEqual({ ok: false, error: QUANTITY_MESSAGES.invalid })
  })

  it('has pt-BR messages', () => {
    expect(QUANTITY_MESSAGES).toEqual({
      required: 'Informe a quantidade.',
      invalid: 'A quantidade deve ser um número inteiro de 1 a 999.'
    })
  })
})
