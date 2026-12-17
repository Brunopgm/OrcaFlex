// Store profile: the store's identity and quote defaults shown on quote PDFs
// (docs/features/10-store-profile-and-quote-pdf.md). Store admins edit it; members read it.
// OrcaFlex serves any kind of store: nothing here is specific to a trade.

/** Accent colours offered for the PDF (a fixed palette keeps every PDF readable). */
export const PDF_COLORS = ['teal', 'blue', 'wine', 'orange', 'graphite'] as const
export type PdfColor = typeof PDF_COLORS[number]

export const PDF_COLOR_HEX: Record<PdfColor, string> = {
  teal: '#0F766E',
  blue: '#1D4ED8',
  wine: '#9F1239',
  orange: '#C2410C',
  graphite: '#374151'
}

export const PDF_COLOR_LABELS: Record<PdfColor, string> = {
  teal: 'Verde-azulado',
  blue: 'Azul',
  wine: 'Vinho',
  orange: 'Laranja',
  graphite: 'Grafite'
}

/** What a store admin sends. Optional texts are '' when not filled in. */
export interface StoreProfileInput {
  /** Name on the PDF (1–80 characters). */
  displayName: string
  /** CPF (11 digits) or CNPJ (14 digits), digits only, or ''. */
  document: string
  /** Phone with area code, 10 or 11 digits, or ''. */
  phone: string
  email: string
  address: string
  website: string
  /** Default validity of a quote, in days (1–365). */
  validityDays: number
  /** Default notes copied into each new quote (payment, delivery, warranty…). */
  defaultNotes: string
  pdfColor: PdfColor
}

export interface StoreProfile extends StoreProfileInput {
  /** Whether the store has a logo; fetched separately (`GET /api/store/logo`). */
  hasLogo: boolean
  /** Changes with every saved profile or logo (optimistic concurrency); 0 before the first save. */
  revision: number
}

/** `GET /api/store/profile`. */
export interface StoreProfileView {
  profile: StoreProfile
  /** False until file storage is configured on the server: logo uploads are refused. */
  logoUploads: boolean
}

export const DEFAULT_VALIDITY_DAYS = 7

/** The profile of a store that never saved one: its name, 7 days, nothing else. */
export function defaultProfile(storeName: string): StoreProfile {
  return {
    displayName: storeName,
    document: '',
    phone: '',
    email: '',
    address: '',
    website: '',
    validityDays: DEFAULT_VALIDITY_DAYS,
    defaultNotes: '',
    pdfColor: 'teal',
    hasLogo: false,
    revision: 0
  }
}
