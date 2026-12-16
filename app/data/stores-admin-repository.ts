import type { AccessResult } from '#shared/access/results'
import type { StoresOverview, StoreStatus, StoreSummary } from '#shared/access/types'
import type { AccessLoadStatus } from './team-repository'

/**
 * Data-access interface for the platform admin's "Lojas", served by `/api/admin` (step 7).
 * API contract: report any change. Never carries a store's catalog or quotes.
 */
export interface StoresAdminRepository {
  load(): Promise<{ status: AccessLoadStatus, overview: StoresOverview }>
  /** Approves a request (by the requester's uid): creates the store with them as its admin. */
  approve(requestId: string): Promise<AccessResult<StoreSummary>>
  reject(requestId: string): Promise<AccessResult<undefined>>
  setStatus(storeId: string, status: StoreStatus, revision: number): Promise<AccessResult<StoreSummary>>
  /** Recovery: makes this email an admin of the store. */
  addAdmin(storeId: string, email: string): Promise<AccessResult<StoreSummary, { email?: string }>>
}
