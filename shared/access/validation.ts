import { normalizeName } from '../catalog/names'
import { MAX_NAME_LENGTH } from '../catalog/validation'
import { emailKey } from './email'
import { ROLES, type MemberInput } from './types'

export const MESSAGES = {
  storeNameRequired: 'Informe o nome da loja.',
  storeNameTooLong: `O nome pode ter no máximo ${MAX_NAME_LENGTH} caracteres.`,
  storeNameTaken: 'Já existe uma loja com esse nome.',
  email: 'Informe um e-mail válido.',
  alreadyInTeam: 'Essa pessoa já está na equipe.',
  role: 'Escolha a função.'
} as const

export interface StoreNameErrors {
  name?: string
}

export function storeNameErrors(name: string): StoreNameErrors {
  const trimmed = name.trim()
  if (!trimmed) return { name: MESSAGES.storeNameRequired }
  if (trimmed.length > MAX_NAME_LENGTH) return { name: MESSAGES.storeNameTooLong }
  return {}
}

/**
 * Key that makes store names unique (case, accents and surrounding spaces ignored). Used as the
 * `storeNames` document ID, so it is encoded and prefixed to always be a valid one.
 */
export function storeNameKey(name: string): string {
  return `k_${encodeURIComponent(normalizeName(name))}`
}

export interface MemberErrors {
  email?: string
  role?: string
}

export function memberInputErrors(input: MemberInput): MemberErrors {
  const errors: MemberErrors = {}
  if (!emailKey(input.email)) errors.email = MESSAGES.email
  if (!(ROLES as readonly string[]).includes(input.role)) errors.role = MESSAGES.role
  return errors
}
