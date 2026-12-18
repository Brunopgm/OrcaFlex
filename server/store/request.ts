import { PDF_COLORS, type PdfColor, type StoreProfileInput } from '#shared/store/types'

// Strict parsing of store profile request bodies: only known keys and types, else `badRequest`.
// Field rules (lengths, CPF/CNPJ, phone) are checked afterwards and answer `invalid`.

type Fields = Record<string, unknown>
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const hasOnly = (value: Fields, keys: readonly string[]) => Object.keys(value).every(key => keys.includes(key))
const bad = { ok: false } as const

const PROFILE_KEYS = ['displayName', 'document', 'phone', 'email', 'address', 'website', 'validityDays', 'defaultNotes', 'pdfColor', 'revision'] as const
const TEXT_KEYS = ['displayName', 'document', 'phone', 'email', 'address', 'website', 'defaultNotes'] as const

/** Texts longer than this are refused before validation (the real limits are far lower). */
const MAX_TEXT = 2000

export function parseProfileUpdate(body: unknown): { ok: true, value: { input: StoreProfileInput, revision: number } } | { ok: false } {
  if (!isFields(body) || !hasOnly(body, PROFILE_KEYS) || !PROFILE_KEYS.every(key => key in body)) return bad
  if (!TEXT_KEYS.every(key => typeof body[key] === 'string' && (body[key] as string).length <= MAX_TEXT)) return bad
  const { validityDays, pdfColor, revision } = body
  if (typeof validityDays !== 'number' || !Number.isFinite(validityDays)) return bad
  if (!PDF_COLORS.includes(pdfColor as PdfColor)) return bad
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0) return bad
  const text = (key: typeof TEXT_KEYS[number]) => body[key] as string
  return {
    ok: true,
    value: {
      revision,
      input: {
        displayName: text('displayName'),
        document: text('document'),
        phone: text('phone'),
        email: text('email'),
        address: text('address'),
        website: text('website'),
        validityDays,
        defaultNotes: text('defaultNotes'),
        pdfColor: pdfColor as PdfColor
      }
    }
  }
}

/** `{ dataUrl }` with a string; the picture itself is checked by `decodeLogo`. */
export function parseLogoUpload(body: unknown): { ok: true, value: string } | { ok: false } {
  if (!isFields(body) || !hasOnly(body, ['dataUrl']) || typeof body.dataUrl !== 'string') return bad
  return { ok: true, value: body.dataUrl }
}
