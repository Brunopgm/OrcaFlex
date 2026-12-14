import { describe, expect, it } from 'vitest'
import { statusAfterFailure, statusAfterLoad } from '~/data/storage-status'

describe('statusAfterLoad', () => {
  it('takes the first load as it is', () => {
    expect(statusAfterLoad('loading', 'empty')).toBe('empty')
    expect(statusAfterLoad('loading', 'reset')).toBe('reset')
  })

  it('shows a reset or disabled saving found by a later load', () => {
    expect(statusAfterLoad('ok', 'reset')).toBe('reset')
    expect(statusAfterLoad('ok', 'savingDisabled')).toBe('savingDisabled')
  })

  it('lifts disabled saving when the data is readable again', () => {
    expect(statusAfterLoad('savingDisabled', 'ok')).toBe('ok')
    expect(statusAfterLoad('newerVersion', 'ok')).toBe('ok')
  })

  it('shows data saved by a newer app version', () => {
    expect(statusAfterLoad('ok', 'newerVersion')).toBe('newerVersion')
  })

  it('keeps a reset warning the user has not dismissed', () => {
    expect(statusAfterLoad('reset', 'ok')).toBe('reset')
  })
})

describe('statusAfterFailure', () => {
  it('turns storage failures into the matching status', () => {
    expect(statusAfterFailure('ok', 'dataReset')).toBe('reset')
    expect(statusAfterFailure('ok', 'savingDisabled')).toBe('savingDisabled')
  })

  it('keeps the newer-version reason when a save is refused', () => {
    expect(statusAfterFailure('newerVersion', 'savingDisabled')).toBe('newerVersion')
  })

  it('leaves the status alone for other failures', () => {
    for (const reason of ['invalid', 'conflict', 'notFound', 'inUse', 'unitLocked', 'saveFailed'] as const) {
      expect(statusAfterFailure('ok', reason)).toBe('ok')
    }
  })
})
