import type { PricingUnit } from '../catalog/types'

/** A catalog item as it was when the line was added (price snapshot). */
export interface LineItemSnapshot {
  itemId: string
  name: string
  pricingUnit: PricingUnit
  /** Price per m², per metre or per unit, in cents. */
  priceCents: number
  /** Units (per-unit items) or pieces with the same measures (per-m² and per-metre items) in one product, 1–999. */
  quantity: number
  /** Per-m² items in a quote: width of each piece, whole centimetres (step 9). */
  widthCm?: number
  /** Per-m² items: length of each piece; per-metre items: length of each piece. Whole centimetres. */
  lengthCm?: number
}

export type LineOrigin = { kind: 'model', modelId: string } | { kind: 'custom' }

/** What a product line is made of, frozen when it is added to a quote. */
export interface LineProduct {
  origin: LineOrigin
  name: string
  items: LineItemSnapshot[]
  /** Fixed model price in cents; replaces the item sum. */
  fixedPriceCents?: number
}

/** A product line of a saved quote. */
export interface QuoteLine extends LineProduct {
  id: string
  /** How many identical products, 1 to 999. Measures belong to each item (step 9). */
  quantity: number
}

export interface Customer {
  name: string
  /** 10 or 11 digits: area code + number, without +55. */
  phone: string
  email?: string
}

/** The member who saved a quote first (ADR 0008). Email and name: personal data, never logged. */
export interface QuoteCreator {
  /** Normalised (trimmed, lower case). */
  email: string
  name?: string
}

export interface Quote {
  id: string
  number: number
  /** ISO 8601 date-time of the first save. */
  createdAt: string
  /** Set by the server on create. Absent on quotes saved before step 8: only admins edit those. */
  createdBy?: QuoteCreator
  customer: Customer
  lines: QuoteLine[]
  totalCents: number
  revision: number
  /**
   * Last day the quote is valid ("YYYY-MM-DD"), and the store's notes, both copied from the store
   * profile by the server on the first save (step 10) so a quote's PDF never changes afterwards.
   * Absent on quotes saved before step 10.
   */
  validUntil?: string
  notes?: string
}

/** What the screen sends to save a quote; number, dates, total and revision are set by storage. */
export interface QuoteInput {
  customer: Customer
  lines: QuoteLine[]
}

/** An item of a product being built: its snapshot with quantity and measures as typed. */
export interface DraftItem extends Omit<LineItemSnapshot, 'quantity' | 'widthCm' | 'lengthCm'> {
  quantityText: string
  /** Per-m² items only; '' otherwise. */
  widthText: string
  /** Per-m² and per-metre items; '' for per-unit items. */
  lengthText: string
}

/** A product line of the quote being built, with quantities and measures as typed. */
export interface DraftLine extends Omit<LineProduct, 'items'> {
  id: string
  items: DraftItem[]
  quantityText: string
}

/** The quote being built, as on screen (fields as typed). */
export interface Draft {
  customer: { name: string, phone: string, email: string }
  lines: DraftLine[]
}
