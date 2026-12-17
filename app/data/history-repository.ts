import type { HistoryEntity, HistoryEntry } from '#shared/history/types'
import type { LoadStatus } from './catalog-repository'

/**
 * Data-access interface for record history, served by `GET /api/history` (step 8, ADR 0008).
 * This is the API contract seen by the screens: report any change to operations or result types.
 */
export interface HistoryRepository {
  /** One record's entries, newest first. `empty` when nothing was recorded. */
  load(entity: HistoryEntity, id: string): Promise<HistoryLoad>
}

export interface HistoryLoad {
  status: LoadStatus
  entries: HistoryEntry[]
}
