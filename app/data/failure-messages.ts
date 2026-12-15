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
      return 'Não foi possível salvar: sem conexão ou erro no servidor. Tente de novo; o que você digitou foi mantido.'
    case 'unauthenticated':
      return 'Sua sessão expirou. Entre de novo; o que você digitou foi mantido.'
  }
}

/** Failures of an edit to a saved quote. Quotes are never deleted, so a missing one is reported plainly. */
export function quoteEditFailureMessage(failure: CatalogFailure<unknown>): string {
  if (failure.reason === 'notFound') return 'Este orçamento não foi encontrado no servidor. Nada foi salvo.'
  return failureMessage(failure, 'quote')
}
