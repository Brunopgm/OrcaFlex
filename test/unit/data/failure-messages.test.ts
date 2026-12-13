import { describe, expect, it } from 'vitest'
import { failureMessage } from '~/data/failure-messages'

describe('failureMessage', () => {
  it('names the record kind', () => {
    expect(failureMessage({ ok: false, reason: 'conflict' }, 'quote')).toBe('Este orçamento foi alterado em outra aba. Feche e abra de novo para ver a versão atual.')
    expect(failureMessage({ ok: false, reason: 'notFound' }, 'quote')).toBe('Este orçamento foi excluído em outra aba.')
    expect(failureMessage({ ok: false, reason: 'conflict' }, 'item')).toContain('Este item foi alterado')
  })

  it('explains a data reset for the right data set', () => {
    expect(failureMessage({ ok: false, reason: 'dataReset' }, 'model')).toContain('o catálogo de exemplo foi restaurado')
    expect(failureMessage({ ok: false, reason: 'dataReset' }, 'quote'))
      .toBe('Os orçamentos salvos neste navegador não puderam ser lidos: uma cópia foi guardada e a lista recomeçou vazia. Nada foi salvo; tente de novo.')
  })
})
