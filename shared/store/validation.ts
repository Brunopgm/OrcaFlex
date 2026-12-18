import { isValidEmail, normalizePhone } from '../quotes/phone'
import { normalizeDocument } from './document'
import { PDF_COLORS, type PdfColor, type StoreProfileInput } from './types'

export const PROFILE_LIMITS = {
  displayName: 80,
  email: 120,
  address: 160,
  website: 120,
  defaultNotes: 1000,
  minDays: 1,
  maxDays: 365
} as const

export const PROFILE_MESSAGES = {
  nameRequired: 'Informe o nome da loja.',
  nameTooLong: 'Use no máximo 80 caracteres.',
  documentInvalid: 'Informe um CPF ou CNPJ válido.',
  phoneInvalid: 'Informe o telefone com DDD, ex.: (11) 90000-0001.',
  emailInvalid: 'Informe um e-mail válido.',
  tooLong: (max: number) => `Use no máximo ${max} caracteres.`,
  daysInvalid: 'Use um número de 1 a 365.',
  colorInvalid: 'Escolha uma das cores.'
} as const

export type ProfileField = 'displayName' | 'document' | 'phone' | 'email' | 'address' | 'website' | 'validityDays' | 'defaultNotes' | 'pdfColor'
export type ProfileErrors = Partial<Record<ProfileField, string>>

/** What the form holds: texts as typed. */
export interface ProfileDraft {
  displayName: string
  document: string
  phone: string
  email: string
  address: string
  website: string
  validityDaysText: string
  defaultNotes: string
  pdfColor: PdfColor
}

/** Checks a profile already in its stored shape (server side and after `profileFromDraft`). */
export function profileErrors(input: StoreProfileInput): ProfileErrors {
  const errors: ProfileErrors = {}
  const name = input.displayName.trim()
  if (!name) errors.displayName = PROFILE_MESSAGES.nameRequired
  else if (name.length > PROFILE_LIMITS.displayName) errors.displayName = PROFILE_MESSAGES.nameTooLong
  if (input.document && normalizeDocument(input.document) !== input.document) errors.document = PROFILE_MESSAGES.documentInvalid
  if (input.phone && normalizePhone(input.phone) !== input.phone) errors.phone = PROFILE_MESSAGES.phoneInvalid
  if (input.email) {
    if (input.email.length > PROFILE_LIMITS.email) errors.email = PROFILE_MESSAGES.tooLong(PROFILE_LIMITS.email)
    else if (!isValidEmail(input.email) || input.email !== input.email.trim()) errors.email = PROFILE_MESSAGES.emailInvalid
  }
  for (const field of ['address', 'website', 'defaultNotes'] as const) {
    if (input[field].length > PROFILE_LIMITS[field]) errors[field] = PROFILE_MESSAGES.tooLong(PROFILE_LIMITS[field])
  }
  if (!Number.isInteger(input.validityDays) || input.validityDays < PROFILE_LIMITS.minDays || input.validityDays > PROFILE_LIMITS.maxDays) {
    errors.validityDays = PROFILE_MESSAGES.daysInvalid
  }
  if (!PDF_COLORS.includes(input.pdfColor)) errors.pdfColor = PROFILE_MESSAGES.colorInvalid
  return errors
}

/** Reads the form: the profile ready to send (digits only, trimmed texts) or its errors. */
export function profileFromDraft(draft: ProfileDraft): { ok: true, value: StoreProfileInput } | { ok: false, errors: ProfileErrors } {
  const documentText = draft.document.trim()
  const phoneText = draft.phone.trim()
  const daysText = draft.validityDaysText.trim()
  const value: StoreProfileInput = {
    displayName: draft.displayName.trim(),
    document: documentText ? normalizeDocument(documentText) ?? documentText : '',
    phone: phoneText ? normalizePhone(phoneText) ?? phoneText : '',
    email: draft.email.trim(),
    address: draft.address.trim(),
    website: draft.website.trim(),
    validityDays: /^\d{1,3}$/.test(daysText) ? Number(daysText) : Number.NaN,
    defaultNotes: draft.defaultNotes.trim(),
    pdfColor: draft.pdfColor
  }
  const errors = profileErrors(value)
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value }
}

/** Adds days to a calendar date "YYYY-MM-DD" (no time zone involved). */
export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const date = new Date(Date.UTC(year!, month! - 1, day! + days))
  return date.toISOString().slice(0, 10)
}

/** The calendar date of an instant in Brazil (America/Sao_Paulo), "YYYY-MM-DD". */
export function brazilDate(instant: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(instant)
}

/** "2026-12-24" → "24/12/2026". */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  return `${day}/${month}/${year}`
}
