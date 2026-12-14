import { describe, expect, it } from 'vitest'
import { formatPhone, isValidEmail, normalizePhone } from '#shared/quotes/phone'

describe('normalizePhone', () => {
  it.each([
    ['(11) 90000-0001', '11900000001'],
    ['11 90000 0001', '11900000001'],
    ['+55 (11) 90000-0001', '11900000001'],
    ['5511900000001', '11900000001'],
    ['(11) 3000-0001', '1130000001'],
    ['551130000001', '1130000001']
  ])('reads %s', (text, digits) => {
    expect(normalizePhone(text)).toBe(digits)
  })

  it.each(['', '90000-0001', '119000000012345', '(11) 9000O-0001', '+1 415 555 0100', '11.90000.0001'])('refuses %s', (text) => {
    expect(normalizePhone(text)).toBeNull()
  })
})

describe('formatPhone', () => {
  it('formats mobile and landline numbers', () => {
    expect(formatPhone('11900000001')).toBe('(11) 90000-0001')
    expect(formatPhone('1130000001')).toBe('(11) 3000-0001')
  })
})

describe('isValidEmail', () => {
  it.each(['maria@exemplo.com', 'a.b@c.com.br'])('accepts %s', (email) => {
    expect(isValidEmail(email)).toBe(true)
  })

  it.each(['maria', 'maria@', 'maria@exemplo', '@exemplo.com', 'ma ria@exemplo.com'])('refuses %s', (email) => {
    expect(isValidEmail(email)).toBe(false)
  })
})
