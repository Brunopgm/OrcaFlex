import type { PricingUnit } from '../catalog/types'

/** A catalog item as it was when the line was added (price snapshot). */
export interface LineItemSnapshot {
  itemId: string
  name: string
  pricingUnit: PricingUnit
  /** Price per m² or per unit, in cents. */
  priceCents: number
  /** Per-unit quantity inside one product (always 1 for per-m² items). */
  quantity: number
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
  /** Whole number from 1 to 999. */
  quantity: number
  /** Present when the line has a per-m² item. Integer centimetres. */
  widthCm?: number
  lengthCm?: number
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
}

/** What the screen sends to save a quote; number, dates, total and revision are set by storage. */
export interface QuoteInput {
  customer: Customer
  lines: QuoteLine[]
}

/** A product line of the quote being built, with quantity and measurements as typed. */
export interface DraftLine extends LineProduct {
  id: string
  quantityText: string
  widthText: string
  lengthText: string
}

/** The quote being built, as on screen (fields as typed). */
export interface Draft {
  customer: { name: string, phone: string, email: string }
  lines: DraftLine[]
}
