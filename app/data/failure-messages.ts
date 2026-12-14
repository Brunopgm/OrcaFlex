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
      return `${ARTICLE[kind]} foi alterado em outra aba. Feche e abra de novo para ver a versão atual.`
    case 'notFound':
      return `${ARTICLE[kind]} foi excluído em outra aba.`
    case 'inUse':
      return deleteBlockedMessage(failure.models)
    case 'unitLocked':
      return unitLockedMessage(failure.models)
    case 'saveFailed':
      return 'Não foi possível salvar neste navegador (armazenamento cheio ou bloqueado). O que você digitou foi mantido.'
    case 'dataReset':
      if (kind === 'quote') {
        return 'Os orçamentos salvos neste navegador não puderam ser lidos: uma cópia foi guardada e a lista recomeçou vazia. Nada foi salvo; tente de novo.'
      }
      return 'Os dados salvos neste navegador não puderam ser lidos: uma cópia foi guardada e o catálogo começou vazio. Nada foi salvo; confira os dados e tente de novo.'
    case 'savingDisabled':
      return 'O salvamento está desativado neste navegador no momento, para não apagar os dados que não puderam ser lidos.'
  }
}

/**
 * Failures of an edit to a saved quote. Quotes are never deleted, so a missing quote means the
 * list was emptied in another tab; after a reset, trying again would only find nothing.
 */
export function quoteEditFailureMessage(failure: CatalogFailure<unknown>): string {
  switch (failure.reason) {
    case 'notFound':
      return 'Este orçamento não está mais salvo neste navegador: a lista de orçamentos foi apagada ou recomeçou vazia em outra aba. Nada foi salvo.'
    case 'dataReset':
      return 'Os orçamentos salvos neste navegador não puderam ser lidos: uma cópia foi guardada e a lista recomeçou vazia, sem este orçamento. Nada foi salvo.'
    default:
      return failureMessage(failure, 'quote')
  }
}
