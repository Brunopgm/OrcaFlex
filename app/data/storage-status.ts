import type { CatalogFailure } from './catalog-repository'
import { blocksSaving } from './versioned-store'
import type { ReadStatus } from './versioned-store'

/** What a storage banner shows: the latest known state of one stored data set. */
export type StorageStatus = ReadStatus | 'loading'

/** Each data set has its own key, backup and status. */
export type DataSet = 'catalog' | 'quotes' | 'draft'

/** Status after a (re)load. A reset warning stays until dismissed; disabled saving lifts when data is readable. */
export function statusAfterLoad(current: StorageStatus, loaded: ReadStatus): StorageStatus {
  if (loaded === 'reset' || blocksSaving(loaded)) return loaded
  return current === 'reset' ? current : loaded
}

/** True while the data set refuses changes (its save buttons stay disabled). */
export function savingBlocked(status: StorageStatus): boolean {
  return status !== 'loading' && blocksSaving(status)
}

/** Status after a failed save or delete: storage failures become visible. */
export function statusAfterFailure(current: StorageStatus, reason: CatalogFailure<unknown>['reason']): StorageStatus {
  if (reason === 'dataReset') return 'reset'
  if (reason === 'savingDisabled') return current === 'newerVersion' ? current : 'savingDisabled'
  return current
}
