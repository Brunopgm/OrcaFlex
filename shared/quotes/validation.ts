import { isValidCents } from '../money'
import { PRICING_UNITS } from '../catalog/types'
import type { Item, ModelItem } from '../catalog/types'
import { MAX_NAME_LENGTH, MESSAGES } from '../catalog/validation'
import { MAX_MEASURE_CM, MAX_QUANTITY, MIN_MEASURE_CM, parseMeasure, parseQuantity } from './measures'
import { isValidEmail, normalizePhone } from './phone'
import { priceLine, quoteTotal } from './pricing'
import type { LinePrice } from './pricing'
import type { Customer, Draft, DraftItem, DraftLine, LineItemSnapshot, LineProduct, QuoteInput, QuoteLine } from './types'

export const CUSTOMER_MESSAGES = {
  nameRequired: 'Informe o nome do cliente.',
  phoneRequired: 'Informe o telefone.',
  phoneInvalid: 'Informe o telefone com DDD, ex.: (11) 90000-0001.',
  emailInvalid: 'Informe um e-mail válido, ex.: nome@exemplo.com.'
} as const

export const QUOTE_MESSAGES = {
  linesRequired: 'Adicione pelo menos um produto.',
  subtotalOverLimit: 'O subtotal passa de R$ 1.000.000,00.',
  totalOverLimit: 'O total passa de R$ 1.000.000,00.',
  productNameRequired: 'Informe o nome do produto.',
  invalidLines: 'Confira os produtos destacados.'
} as const

export type CustomerErrors = Partial<Record<'name' | 'phone' | 'email', string>>
/** Errors of one item of a product line (its quantity and measures, step 9). */
export type ItemErrors = Partial<Record<'quantity' | 'width' | 'length', string>>

/** Errors of a product line: its own quantity and subtotal, and each item's, by item index. */
export interface LineErrors {
  quantity?: string
  subtotal?: string
  items?: Record<number, ItemErrors>
}

export interface DraftLineState {
  errors: LineErrors
  /** Null while the line can't be priced (invalid quantity or measurements). */
  price: LinePrice | null
  /** The line ready to save, when valid. */
  line?: QuoteLine
}

export interface DraftErrors {
  customer: CustomerErrors
  /** Errors of each invalid line, by line id. */
  lines: Record<string, LineErrors>
  quote?: string
}

/** Reads one item as typed: its snapshot with quantity and measures, or its errors. */
export function draftItemState(draftItem: DraftItem): { errors: ItemErrors, item?: LineItemSnapshot } {
  const errors: ItemErrors = {}
  const { quantityText, widthText, lengthText, ...snapshot } = draftItem
  const quantity = parseQuantity(quantityText)
  if (!quantity.ok) errors.quantity = quantity.error

  const item: LineItemSnapshot = { ...snapshot, quantity: quantity.ok ? quantity.value : 0 }
  if (draftItem.pricingUnit === 'perSquareMeter') {
    const width = parseMeasure(widthText)
    if (width.ok) item.widthCm = width.cm
    else errors.width = width.error
  }
  if (draftItem.pricingUnit !== 'perUnit') {
    const length = parseMeasure(lengthText)
    if (length.ok) item.lengthCm = length.cm
    else errors.length = length.error
  }
  return Object.keys(errors).length > 0 ? { errors } : { errors, item }
}

/** Reads one line of the quote being built: parsed values, errors and price. */
export function draftLineState(draftLine: DraftLine): DraftLineState {
  const errors: LineErrors = {}
  const quantity = parseQuantity(draftLine.quantityText)
  if (!quantity.ok) errors.quantity = quantity.error

  const items: LineItemSnapshot[] = []
  draftLine.items.forEach((draftItem, index) => {
    const state = draftItemState(draftItem)
    if (state.item) items.push(state.item)
    else errors.items = { ...errors.items, [index]: state.errors }
  })

  if (!quantity.ok || errors.items) return { errors, price: null }

  const { id, origin, name, fixedPriceCents } = draftLine
  const line: QuoteLine = { id, origin, name, items, quantity: quantity.value }
  if (fixedPriceCents !== undefined) line.fixedPriceCents = fixedPriceCents

  const price = priceLine(line)
  if (price?.overLimit) errors.subtotal = QUOTE_MESSAGES.subtotalOverLimit
  return Object.keys(errors).length > 0 ? { errors, price } : { errors, price, line }
}

/** Checks the customer as typed and returns it ready to save (phone as digits, no empty email). */
export function customerFromDraft(draft: Draft['customer']): { errors: CustomerErrors, customer?: Customer } {
  const errors: CustomerErrors = {}
  const name = draft.name.trim()
  const email = draft.email.trim()
  const phone = normalizePhone(draft.phone)

  if (name === '') errors.name = CUSTOMER_MESSAGES.nameRequired
  else if (name.length > MAX_NAME_LENGTH) errors.name = MESSAGES.nameTooLong
  if (draft.phone.trim() === '') errors.phone = CUSTOMER_MESSAGES.phoneRequired
  else if (!phone) errors.phone = CUSTOMER_MESSAGES.phoneInvalid
  if (email !== '' && !isValidEmail(email)) errors.email = CUSTOMER_MESSAGES.emailInvalid

  if (Object.keys(errors).length > 0) return { errors }
  return { errors, customer: email === '' ? { name, phone: phone! } : { name, phone: phone!, email } }
}

/** Turns the quote being built into a quote to save, or every error to show. */
export function quoteFromDraft(draft: Draft):
  | { ok: true, input: QuoteInput, totalCents: number }
  | { ok: false, errors: DraftErrors } {
  const { errors: customerErrors, customer } = customerFromDraft(draft.customer)
  const errors: DraftErrors = { customer: customerErrors, lines: {} }

  const lines: QuoteLine[] = []
  const subtotals: number[] = []
  for (const draftLine of draft.lines) {
    const state = draftLineState(draftLine)
    if (state.line && state.price) {
      lines.push(state.line)
      subtotals.push(state.price.subtotalCents)
    }
    else {
      errors.lines[draftLine.id] = state.errors
    }
  }

  const total = quoteTotal(subtotals)
  if (draft.lines.length === 0) errors.quote = QUOTE_MESSAGES.linesRequired
  else if (Object.keys(errors.lines).length === 0 && total.overLimit) errors.quote = QUOTE_MESSAGES.totalOverLimit

  const valid = customer && Object.keys(errors.lines).length === 0 && !errors.quote
  return valid ? { ok: true, input: { customer, lines }, totalCents: total.totalCents } : { ok: false, errors }
}

export type QuoteErrors = Partial<Record<'name' | 'phone' | 'email' | 'lines' | 'total', string>>

/**
 * Checks a quote to save as untrusted input (storage and the future API run this, not only the
 * screen). Returns an error per field; empty when valid.
 */
export function quoteInputErrors(input: QuoteInput): QuoteErrors {
  const errors: QuoteErrors = {}
  const { customer } = input
  const name = customer.name.trim()

  if (name === '') errors.name = CUSTOMER_MESSAGES.nameRequired
  else if (name.length > MAX_NAME_LENGTH) errors.name = MESSAGES.nameTooLong
  if (!/^\d{10,11}$/.test(customer.phone)) errors.phone = CUSTOMER_MESSAGES.phoneInvalid
  if (customer.email !== undefined && !isValidEmail(customer.email)) errors.email = CUSTOMER_MESSAGES.emailInvalid

  if (input.lines.length === 0) {
    errors.lines = QUOTE_MESSAGES.linesRequired
    return errors
  }

  const ids = new Set(input.lines.map(line => line.id))
  if (ids.size !== input.lines.length || !input.lines.every(isValidLine)) {
    errors.lines = QUOTE_MESSAGES.invalidLines
    return errors
  }

  const prices = input.lines.map(line => priceLine(line)!)
  if (prices.some(price => price.overLimit)) errors.lines = QUOTE_MESSAGES.subtotalOverLimit
  else if (quoteTotal(prices.map(price => price.subtotalCents)).overLimit) errors.total = QUOTE_MESSAGES.totalOverLimit
  return errors
}

const isMeasure = (value: number | undefined) =>
  value !== undefined && Number.isInteger(value) && value >= MIN_MEASURE_CM && value <= MAX_MEASURE_CM

/** A line to save: valid product, valid quantity and every measured item with its measures. */
function isValidLine(line: QuoteLine): boolean {
  if (!isValidProduct(line) || !isQuantity(line.quantity)) return false
  return line.items.every((item) => {
    if (item.pricingUnit === 'perSquareMeter') return isMeasure(item.widthCm) && isMeasure(item.lengthCm)
    if (item.pricingUnit === 'perMeter') return isMeasure(item.lengthCm)
    return true
  })
}

/** Measures an item may carry: per-m² width and length, per-metre length, per-unit none (any may be missing). */
function hasAllowedMeasures(item: LineItemSnapshot): boolean {
  const optionalMeasure = (value: number | undefined) => value === undefined || isMeasure(value)
  if (item.pricingUnit === 'perSquareMeter') return optionalMeasure(item.widthCm) && optionalMeasure(item.lengthCm)
  if (item.pricingUnit === 'perMeter') return item.widthCm === undefined && optionalMeasure(item.lengthCm)
  return item.widthCm === undefined && item.lengthCm === undefined
}

const isQuantity = (value: number) => Number.isInteger(value) && value >= 1 && value <= MAX_QUANTITY

/** A frozen product (name, item snapshots, fixed price) is complete and within the limits. */
export function isValidProduct(product: LineProduct): boolean {
  const name = product.name.trim()
  if (name === '' || name.length > MAX_NAME_LENGTH || product.items.length === 0) return false
  if (product.fixedPriceCents !== undefined && !isValidCents(product.fixedPriceCents)) return false
  if (product.origin.kind === 'custom' && product.fixedPriceCents !== undefined) return false

  return product.items.every(item =>
    item.name.trim() !== ''
    && PRICING_UNITS.includes(item.pricingUnit)
    && isValidCents(item.priceCents)
    && isQuantity(item.quantity)
    && hasAllowedMeasures(item))
}

/** Checks a custom product before it is added to the quote. */
export function customProductErrors(name: string, entries: readonly ModelItem[], items: readonly Item[]): Partial<Record<'name' | 'items', string>> {
  const errors: Partial<Record<'name' | 'items', string>> = {}
  if (name.trim() === '') errors.name = QUOTE_MESSAGES.productNameRequired
  else if (name.trim().length > MAX_NAME_LENGTH) errors.name = MESSAGES.nameTooLong

  if (entries.length === 0) errors.items = MESSAGES.modelItemsRequired
  else if (new Set(entries.map(entry => entry.itemId)).size !== entries.length) errors.items = MESSAGES.modelItemRepeated
  else if (entries.some(entry => !items.some(item => item.id === entry.itemId))) errors.items = MESSAGES.modelItemUnknown
  else if (entries.some(entry => !Number.isInteger(entry.quantity) || entry.quantity < 1 || entry.quantity > MAX_QUANTITY)) {
    errors.items = MESSAGES.quantityInvalid
  }
  return errors
}
