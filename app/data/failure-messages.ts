import type { AccessFailure } from '#shared/access/results'
import { MESSAGES } from '#shared/access/validation'
import { deleteBlockedMessage, unitLockedMessage } from '#shared/catalog/rules'
import type { CatalogFailure } from './catalog-repository'

export type RecordKind = 'item' | 'model' | 'quote'

const ARTICLE: Record<RecordKind, string> = { item: 'Este item', model: 'Este modelo', quote: 'Este orçamento' }

/** pt-BR message for a failed save or delete. `invalid` errors are shown on their fields instead. */
export function failureMessage(failure: CatalogFailure<unknown>, kind: RecordKind): string {
  switch (failure.reason) {
    case 'invalid':
      return 'Corrija os campos destacados.'
    case 'conflict':
      return `${ARTICLE[kind]} foi alterado por outra pessoa ou em outra aba. Feche e abra de novo para ver a versão atual.`
    case 'notFound':
      return `${ARTICLE[kind]} foi excluído por outra pessoa ou em outra aba.`
    case 'inUse':
      return deleteBlockedMessage(failure.models)
    case 'unitLocked':
      return unitLockedMessage(failure.models)
    case 'saveFailed':
      return SAVE_FAILED
    case 'unauthenticated':
      return SESSION_EXPIRED
    case 'noStore':
      return NO_STORE
    case 'forbidden':
      return kind === 'quote' ? QUOTE_FORBIDDEN : CATALOG_FORBIDDEN
  }
}

const QUOTE_FORBIDDEN = 'Você só pode editar orçamentos criados por você. Nada foi salvo.'
const CATALOG_FORBIDDEN = 'Somente administradores alteram os cadastros. Nada foi salvo.'
const SAVE_FAILED = 'Não foi possível salvar: sem conexão ou erro no servidor. Tente de novo; o que você digitou foi mantido.'
const SESSION_EXPIRED = 'Sua sessão expirou. Entre de novo; o que você digitou foi mantido.'
const NO_STORE = 'Você não tem mais acesso a esta loja. Nada foi salvo.'

/** pt-BR message for a failed account, team or stores-admin action. `invalid` errors go on their fields. */
export function accessFailureMessage(failure: AccessFailure<unknown>): string {
  switch (failure.reason) {
    case 'invalid':
      return 'Corrija os campos destacados.'
    case 'conflict':
      return 'Os dados mudaram em outra aba ou por outra pessoa. A lista foi atualizada; confira e tente de novo.'
    case 'notFound':
      return 'Não encontrado: já foi removido ou decidido por outra pessoa. A lista foi atualizada.'
    case 'lastAdmin':
      return 'A loja precisa de pelo menos um administrador.'
    case 'unavailable':
      return 'Este e-mail não pode ser adicionado.'
    case 'nameTaken':
      return MESSAGES.storeNameTaken
    case 'noStore':
      return NO_STORE
    case 'forbidden':
      return 'Você não tem permissão para fazer isso.'
    case 'saveFailed':
      return SAVE_FAILED
    case 'unauthenticated':
      return SESSION_EXPIRED
  }
}

/** Failures of an edit to a saved quote. Quotes are never deleted, so a missing one is reported plainly. */
export function quoteEditFailureMessage(failure: CatalogFailure<unknown>): string {
  if (failure.reason === 'notFound') return 'Este orçamento não foi encontrado no servidor. Nada foi salvo.'
  return failureMessage(failure, 'quote')
}
