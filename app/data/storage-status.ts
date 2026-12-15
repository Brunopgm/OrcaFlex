import type { LoadStatus } from './catalog-repository'
import type { ReadStatus } from './versioned-store'

/** Catalog and saved quotes, from the server: `loading` until the first answer. */
export type ServerDataStatus = LoadStatus | 'loading'

/** The quote being built, kept on this device (`orcaflex.draft`). */
export type DraftStatus = ReadStatus | 'loading'

/** Each data set has its own status and banner. */
export type DataSet = 'catalog' | 'quotes' | 'draft'

export interface DataStatuses {
  catalog: ServerDataStatus
  quotes: ServerDataStatus
  draft: DraftStatus
}
