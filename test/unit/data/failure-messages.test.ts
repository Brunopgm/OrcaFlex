import { describe, expect, it } from 'vitest'
import { failureMessage, quoteEditFailureMessage } from '~/data/failure-messages'

describe('failureMessage', () => {
  it('names the record kind', () => {
    expect(failureMessage({ ok: false, reason: 'conflict' }, 'quote')).toBe('Este orçamento foi alterado em outra aba. Feche e abra de novo para ver a versão atual.')
    expect(failureMessage({ ok: false, reason: 'notFound' }, 'item')).toBe('Este item foi excluído em outra aba.')
    expect(failureMessage({ ok: false, reason: 'conflict' }, 'item')).toContain('Este item foi alterado')
  })

  it('explains a data reset for the right data set', () => {
    expect(failureMessage({ ok: false, reason: 'dataReset' }, 'model')).toContain('o catálogo começou vazio')
    expect(failureMessage({ ok: false, reason: 'dataReset' }, 'quote'))
      .toBe('Os orçamentos salvos neste navegador não puderam ser lidos: uma cópia foi guardada e a lista recomeçou vazia. Nada foi salvo; tente de novo.')
  })
})

describe('quoteEditFailureMessage', () => {
  it('never says a quote was deleted: quotes are only lost when the list is emptied', () => {
    expect(quoteEditFailureMessage({ ok: false, reason: 'notFound' }))
      .toBe('Este orçamento não está mais salvo neste navegador: a lista de orçamentos foi apagada ou recomeçou vazia em outra aba. Nada foi salvo.')
  })

  it('does not ask to try again after a reset, which would only find nothing', () => {
    const message = quoteEditFailureMessage({ ok: false, reason: 'dataReset' })
    expect(message).toBe('Os orçamentos salvos neste navegador não puderam ser lidos: uma cópia foi guardada e a lista recomeçou vazia, sem este orçamento. Nada foi salvo.')
    expect(message).not.toContain('tente de novo')
  })

  it('uses the common messages for the other failures', () => {
    expect(quoteEditFailureMessage({ ok: false, reason: 'conflict' })).toBe(failureMessage({ ok: false, reason: 'conflict' }, 'quote'))
    expect(quoteEditFailureMessage({ ok: false, reason: 'saveFailed' })).toBe(failureMessage({ ok: false, reason: 'saveFailed' }, 'quote'))
  })
})
