import type { AccessResult } from '#shared/access/results'
import type { Me } from '#shared/access/types'
import type { StoreNameErrors } from '#shared/access/validation'

/**
 * Data-access interface for the signed-in person's own account, served by `GET /api/me` and
 * `/api/store-requests` (step 7, ADR 0007). API contract: report any change.
 */
export interface AccountRepository {
  me(): Promise<MeLoad>
  /** Asks the platform admin to register a store with this name. */
  requestStore(storeName: string): Promise<AccessResult<{ storeName: string, status: 'pending' }, StoreNameErrors>>
  /** Withdraws the person's own request (pending or rejected). */
  cancelRequest(): Promise<AccessResult<undefined>>
}

export type MeLoad = { status: 'ok', me: Me } | { status: 'unauthenticated' | 'serverError' | 'loadFailed' }

export type { AccessFailure, AccessResult } from '#shared/access/results'
