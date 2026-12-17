import { describe, expect, it } from 'vitest'
import { documentLabel, isValidCnpj, isValidCpf, maskDocument, maskPhone, normalizeDocument } from '#shared/store/document'
import { base64Bytes, MAX_LOGO_BYTES, sniffLogoType, splitLogoDataUrl } from '#shared/store/logo'
import { parseStoreProfile, parseStoreProfileView } from '#shared/store/parse'
import { defaultProfile, type StoreProfileInput } from '#shared/store/types'
import { addDays, brazilDate, formatDate, PROFILE_MESSAGES, profileErrors, profileFromDraft, type ProfileDraft } from '#shared/store/validation'

// Fictitious store data only.
const input = (overrides: Partial<StoreProfileInput> = {}): StoreProfileInput => ({
  displayName: 'Loja Exemplo',
  document: '00000000000191',
  phone: '11900000000',
  email: 'contato@lojaexemplo.com.br',
  address: 'Rua das Flores, 100',
  website: 'instagram.com/lojaexemplo',
  validityDays: 7,
  defaultNotes: 'Pagamento na entrega.',
  pdfColor: 'teal',
  ...overrides
})

const draft = (overrides: Partial<ProfileDraft> = {}): ProfileDraft => ({
  displayName: ' Loja Exemplo ',
  document: '00.000.000/0001-91',
  phone: '(11) 90000-0000',
  email: ' contato@lojaexemplo.com.br ',
  address: '',
  website: '',
  validityDaysText: '15',
  defaultNotes: '',
  pdfColor: 'blue',
  ...overrides
})

describe('CPF and CNPJ', () => {
  it('checks the check digits', () => {
    expect(isValidCpf('52998224725')).toBe(true)
    expect(isValidCpf('52998224724')).toBe(false)
    expect(isValidCpf('11111111111')).toBe(false)
    expect(isValidCnpj('00000000000191')).toBe(true)
    expect(isValidCnpj('00000000000192')).toBe(false)
    expect(normalizeDocument('529.982.247-25')).toBe('52998224725')
    expect(normalizeDocument('123')).toBeNull()
  })

  it('masks while typing and labels stored digits', () => {
    expect(maskDocument('529982')).toBe('529.982')
    expect(maskDocument('52998224725')).toBe('529.982.247-25')
    expect(maskDocument('00000000000191')).toBe('00.000.000/0001-91')
    expect(documentLabel('52998224725')).toBe('CPF 529.982.247-25')
    expect(documentLabel('00000000000191')).toBe('CNPJ 00.000.000/0001-91')
    expect(documentLabel('')).toBe('')
    expect(maskPhone('11900000000')).toBe('(11) 90000-0000')
    expect(maskPhone('1130000000')).toBe('(11) 3000-0000')
  })
})

describe('profileErrors', () => {
  it('accepts a full profile and one with only the name', () => {
    expect(profileErrors(input())).toEqual({})
    expect(profileErrors({ ...defaultProfile('Loja Exemplo') })).toEqual({})
  })

  it.each([
    ['displayName', { displayName: ' ' }, PROFILE_MESSAGES.nameRequired],
    ['displayName', { displayName: 'x'.repeat(81) }, PROFILE_MESSAGES.nameTooLong],
    ['document', { document: '00000000000192' }, PROFILE_MESSAGES.documentInvalid],
    ['document', { document: '00.000.000/0001-91' }, PROFILE_MESSAGES.documentInvalid],
    ['phone', { phone: '119' }, PROFILE_MESSAGES.phoneInvalid],
    ['email', { email: 'contato@' }, PROFILE_MESSAGES.emailInvalid],
    ['address', { address: 'x'.repeat(161) }, PROFILE_MESSAGES.tooLong(160)],
    ['defaultNotes', { defaultNotes: 'x'.repeat(1001) }, PROFILE_MESSAGES.tooLong(1000)],
    ['validityDays', { validityDays: 0 }, PROFILE_MESSAGES.daysInvalid],
    ['validityDays', { validityDays: 366 }, PROFILE_MESSAGES.daysInvalid],
    ['validityDays', { validityDays: 1.5 }, PROFILE_MESSAGES.daysInvalid],
    ['pdfColor', { pdfColor: 'pink' as never }, PROFILE_MESSAGES.colorInvalid]
  ])('refuses an invalid %s', (field, overrides, message) => {
    expect(profileErrors(input(overrides))).toEqual({ [field]: message })
  })
})

describe('profileFromDraft', () => {
  it('trims texts and keeps digits only', () => {
    expect(profileFromDraft(draft())).toEqual({ ok: true, value: input({ email: 'contato@lojaexemplo.com.br', address: '', website: '', defaultNotes: '', validityDays: 15, pdfColor: 'blue' }) })
  })

  it('reports errors as typed', () => {
    expect(profileFromDraft(draft({ displayName: '', document: '123', validityDaysText: 'abc' }))).toEqual({
      ok: false,
      errors: { displayName: PROFILE_MESSAGES.nameRequired, document: PROFILE_MESSAGES.documentInvalid, validityDays: PROFILE_MESSAGES.daysInvalid }
    })
  })
})

describe('dates', () => {
  it('adds days across months and years and formats them', () => {
    expect(addDays('2026-12-17', 7)).toBe('2026-12-24')
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(formatDate('2027-01-02')).toBe('02/01/2027')
  })

  it('uses the Brazilian calendar date', () => {
    // 01:30 UTC on the 18th is still the 17th in São Paulo.
    expect(brazilDate(new Date('2026-12-18T01:30:00Z'))).toBe('2026-12-17')
  })
})

describe('logo rules', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0])
  const jpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0])
  const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')

  it('recognises PNG and JPEG by their bytes only', () => {
    expect(sniffLogoType(png)).toBe('image/png')
    expect(sniffLogoType(jpeg)).toBe('image/jpeg')
    expect(sniffLogoType(svg)).toBeNull()
  })

  it('accepts only PNG or JPEG base64 data URLs', () => {
    expect(splitLogoDataUrl('data:image/png;base64,iVBORw0KGgo=')).toEqual({ type: 'image/png', base64: 'iVBORw0KGgo=' })
    expect(splitLogoDataUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull()
    expect(splitLogoDataUrl('data:image/png,raw')).toBeNull()
    expect(splitLogoDataUrl('https://example.com/logo.png')).toBeNull()
  })

  it('measures the decoded size', () => {
    expect(base64Bytes('iVBORw0KGgo=')).toBe(8)
    expect(base64Bytes('A'.repeat(Math.ceil(MAX_LOGO_BYTES / 3) * 4))).toBeGreaterThanOrEqual(MAX_LOGO_BYTES)
  })
})

describe('parse', () => {
  it('reads a profile view and refuses malformed data', () => {
    const profile = { ...input(), hasLogo: true, revision: 3 }
    expect(parseStoreProfileView({ profile, logoUploads: false })).toEqual({ profile, logoUploads: false })
    expect(parseStoreProfile({ ...profile, pdfColor: 'pink' })).toBeNull()
    expect(parseStoreProfile({ ...profile, revision: -1 })).toBeNull()
    expect(parseStoreProfile({ ...profile, phone: 11 })).toBeNull()
    expect(parseStoreProfileView({ profile })).toBeNull()
  })
})
