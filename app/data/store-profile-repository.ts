import type { AccessFailure, AccessResult } from '#shared/access/results'
import type { StoreProfile, StoreProfileInput, StoreProfileView } from '#shared/store/types'
import type { ProfileErrors } from '#shared/store/validation'
import type { AccessLoadStatus } from './team-repository'

/** A logo upload: refused while file storage is not configured, or with a message for the picture. */
export type LogoUploadResult =
  | AccessResult<StoreProfile, { logo?: string }>
  | { ok: false, reason: 'logoUnavailable' }

/**
 * Data-access interface for the store profile and logo, served by `/api/store/profile` and
 * `/api/store/logo` (step 10). Members load them (quote PDFs); only store admins change them.
 * API contract: report any change.
 */
export interface StoreProfileRepository {
  load(): Promise<{ status: AccessLoadStatus, view: StoreProfileView | null }>
  save(input: StoreProfileInput, revision: number): Promise<AccessResult<StoreProfile, ProfileErrors>>
  /** The logo as a `data:image/png|jpeg;base64,…` URL, or null when there is none or it could not be loaded. */
  loadLogo(): Promise<string | null>
  uploadLogo(dataUrl: string): Promise<LogoUploadResult>
  removeLogo(): Promise<AccessResult<StoreProfile>>
}

export type { AccessFailure }
