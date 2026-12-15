import { describe, expect, it } from 'vitest'
import { failureMessage, quoteEditFailureMessage } from '~/data/failure-messages'

describe('failureMessage', () => {
  it('names the record kind', () => {
    expect(failureMessage({ ok: false, reason: 'conflict' }, 'quote')).toBe('Este orçamento foi alterado por outra pessoa ou em outra aba. Feche e abra de novo para ver a versão atual.')
    expect(failureMessage({ ok: false, reason: 'notFound' }, 'item')).toBe('Este item foi excluído por outra pessoa ou em outra aba.')
    expect(failureMessage({ ok: false, reason: 'conflict' }, 'item')).toContain('Este item foi alterado')
  })

  it('explains server and sign-in failures, keeping what was typed', () => {
    expect(failureMessage({ ok: false, reason: 'saveFailed' }, 'model'))
      .toBe('Não foi possível salvar: sem conexão ou erro no servidor. Tente de novo; o que você digitou foi mantido.')
    expect(failureMessage({ ok: false, reason: 'unauthenticated' }, 'quote'))
      .toBe('Sua sessão expirou. Entre de novo; o que você digitou foi mantido.')
  })
})

describe('quoteEditFailureMessage', () => {
  it('reports a missing quote without saying it was deleted (quotes have no delete)', () => {
    expect(quoteEditFailureMessage({ ok: false, reason: 'notFound' }))
      .toBe('Este orçamento não foi encontrado no servidor. Nada foi salvo.')
  })

  it('uses the common messages for the other failures', () => {
    expect(quoteEditFailureMessage({ ok: false, reason: 'conflict' })).toBe(failureMessage({ ok: false, reason: 'conflict' }, 'quote'))
    expect(quoteEditFailureMessage({ ok: false, reason: 'saveFailed' })).toBe(failureMessage({ ok: false, reason: 'saveFailed' }, 'quote'))
    expect(quoteEditFailureMessage({ ok: false, reason: 'unauthenticated' })).toBe(failureMessage({ ok: false, reason: 'unauthenticated' }, 'quote'))
  })
})
