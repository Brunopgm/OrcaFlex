import { describe, expect, it } from 'vitest'
import { describeError } from '../../../server/log'

// Firestore messages can quote document paths such as members/<email>: personal data that must
// never reach the logs (CLAUDE.md). Only the error's name and code are kept.
describe('describeError', () => {
  it('keeps the name and code, never the message', () => {
    const error = Object.assign(new Error('No document to update: projects/p/databases/(default)/documents/members/pessoa.teste@example.com'), { code: 5 })
    expect(describeError(error)).toBe('Error (code 5)')
  })

  it('keeps a string code', () => {
    expect(describeError(Object.assign(new TypeError('x'), { code: 'aborted' }))).toBe('TypeError (code aborted)')
  })

  it('gives only the name without a code', () => {
    expect(describeError(new RangeError('pessoa.teste@example.com'))).toBe('RangeError')
  })

  it('says nothing about values that are not errors', () => {
    expect(describeError('members/pessoa.teste@example.com')).toBe('unknown error')
    expect(describeError({ code: 7, message: 'pessoa.teste@example.com' })).toBe('unknown error')
  })
})
