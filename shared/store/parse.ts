import { PDF_COLORS, type PdfColor, type StoreProfile, type StoreProfileView } from './types'

// Untrusted data (API replies, Firestore documents) → typed profile, or null when malformed.

type Fields = Record<string, unknown>
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string'

export function parseStoreProfile(raw: unknown): StoreProfile | null {
  if (!isFields(raw)) return null
  const { displayName, document, phone, email, address, website, validityDays, defaultNotes, pdfColor, hasLogo, revision } = raw
  if (![displayName, document, phone, email, address, website, defaultNotes].every(isText)) return null
  if (typeof validityDays !== 'number' || !Number.isInteger(validityDays)) return null
  if (!PDF_COLORS.includes(pdfColor as PdfColor) || typeof hasLogo !== 'boolean') return null
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0) return null
  return {
    displayName: displayName as string,
    document: document as string,
    phone: phone as string,
    email: email as string,
    address: address as string,
    website: website as string,
    validityDays,
    defaultNotes: defaultNotes as string,
    pdfColor: pdfColor as PdfColor,
    hasLogo,
    revision
  }
}

export function parseStoreProfileView(raw: unknown): StoreProfileView | null {
  if (!isFields(raw) || typeof raw.logoUploads !== 'boolean') return null
  const profile = parseStoreProfile(raw.profile)
  return profile ? { profile, logoUploads: raw.logoUploads } : null
}
