import { isValidCents } from '../money'
import { isNameTaken } from './names'
import { PRICING_UNITS } from './types'
import type { Catalog, Item, ItemInput, ModelInput } from './types'

/** Longest item or model name, counted without surrounding spaces. */
export const MAX_NAME_LENGTH = 80
/** Units or pieces of one item in a model (step 9). Same bound as quote quantities. */
export const MAX_ITEM_QUANTITY = 999

export const MESSAGES = {
  itemNameRequired: 'Informe o nome do item.',
  nameTooLong: `O nome pode ter no máximo ${MAX_NAME_LENGTH} caracteres.`,
  itemNameTaken: 'Já existe um item com esse nome',
  modelNameRequired: 'Informe o nome do modelo.',
  modelNameTaken: 'Já existe um modelo com esse nome',
  pricingUnitRequired: 'Escolha como o item é cobrado.',
  priceInvalid: 'Informe um valor entre R$ 0,00 e R$ 1.000.000,00.',
  modelItemsRequired: 'Adicione pelo menos um item.',
  modelItemRepeated: 'Cada item só pode aparecer uma vez no modelo.',
  modelItemUnknown: 'Um dos itens não existe mais no cadastro.',
  quantityInvalid: 'A quantidade deve ser um número inteiro de 1 a 999.'
} as const

export type ItemErrors = Partial<Record<keyof ItemInput, string>>
export type ModelErrors = Partial<Record<keyof ModelInput, string>>

/** Field errors for an item; empty when valid. `exceptId` is the item being edited. */
export function itemErrors(input: ItemInput, items: readonly Item[], exceptId?: string): ItemErrors {
  const errors: ItemErrors = {}

  if (!input.name.trim()) errors.name = MESSAGES.itemNameRequired
  else if (input.name.trim().length > MAX_NAME_LENGTH) errors.name = MESSAGES.nameTooLong
  else if (isNameTaken(input.name, items, exceptId)) errors.name = MESSAGES.itemNameTaken

  if (!PRICING_UNITS.includes(input.pricingUnit)) errors.pricingUnit = MESSAGES.pricingUnitRequired
  if (!isValidCents(input.priceCents)) errors.priceCents = MESSAGES.priceInvalid

  return errors
}

/** Field errors for a model; empty when valid. `exceptId` is the model being edited. */
export function modelErrors(input: ModelInput, catalog: Catalog, exceptId?: string): ModelErrors {
  const errors: ModelErrors = {}

  if (!input.name.trim()) errors.name = MESSAGES.modelNameRequired
  else if (input.name.trim().length > MAX_NAME_LENGTH) errors.name = MESSAGES.nameTooLong
  else if (isNameTaken(input.name, catalog.models, exceptId)) errors.name = MESSAGES.modelNameTaken

  const itemsError = modelItemsError(input, catalog)
  if (itemsError) errors.items = itemsError

  if (input.fixedPriceCents !== undefined && !isValidCents(input.fixedPriceCents)) {
    errors.fixedPriceCents = MESSAGES.priceInvalid
  }

  return errors
}

function modelItemsError({ items }: ModelInput, catalog: Catalog): string | undefined {
  if (items.length === 0) return MESSAGES.modelItemsRequired
  if (new Set(items.map(entry => entry.itemId)).size !== items.length) return MESSAGES.modelItemRepeated

  for (const entry of items) {
    const item = catalog.items.find(candidate => candidate.id === entry.itemId)
    if (!item) return MESSAGES.modelItemUnknown

    // Units for per-unit items, pieces for per-m² and per-metre items (step 9).
    const validQuantity = Number.isInteger(entry.quantity) && entry.quantity >= 1 && entry.quantity <= MAX_ITEM_QUANTITY
    if (!validQuantity) return MESSAGES.quantityInvalid
  }

  return undefined
}
