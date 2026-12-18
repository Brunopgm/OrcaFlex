import type { LogoType } from '#shared/store/logo'
import { getStoreFilesBucket } from '../utils/firestore'

// Where store logos live (docs/features/10-store-profile-and-quote-pdf.md, ADR 0009). The routes
// only see this interface: Cloud Storage (Firebase Storage) today, anything else later. Browsers
// never reach the bucket: the storage rules deny all client access and logos pass through the API.

export interface StoredLogo {
  bytes: Buffer
  type: LogoType
}

export interface LogoStorage {
  save(storeId: string, logo: StoredLogo): Promise<void>
  load(storeId: string): Promise<StoredLogo | null>
  remove(storeId: string): Promise<void>
}

/** Object name of a store's logo: one per store, replaced on each upload. */
export function logoObjectName(storeId: string): string {
  if (!storeId) throw new Error('A store ID is required.')
  return `stores/${storeId}/logo`
}

/** The parts of a Cloud Storage bucket this module uses; tests pass a fake. */
export interface BucketLike {
  file(name: string): {
    save(data: Buffer, options: { contentType: string, resumable: boolean, metadata: { cacheControl: string } }): Promise<unknown>
    download(): Promise<[Buffer]>
    getMetadata(): Promise<[{ contentType?: string }]>
    delete(options: { ignoreNotFound: boolean }): Promise<unknown>
    exists(): Promise<[boolean]>
  }
}

export function bucketLogoStorage(bucket: BucketLike): LogoStorage {
  return {
    async save(storeId, logo) {
      await bucket.file(logoObjectName(storeId)).save(logo.bytes, {
        contentType: logo.type,
        resumable: false,
        metadata: { cacheControl: 'private, no-store' }
      })
    },
    async load(storeId) {
      const file = bucket.file(logoObjectName(storeId))
      const [exists] = await file.exists()
      if (!exists) return null
      const [[bytes], [metadata]] = await Promise.all([file.download(), file.getMetadata()])
      const type = metadata.contentType === 'image/jpeg' ? 'image/jpeg' : 'image/png'
      return { bytes, type }
    },
    async remove(storeId) {
      await bucket.file(logoObjectName(storeId)).delete({ ignoreNotFound: true })
    }
  }
}

/** The configured logo storage, or null while no bucket is configured (uploads are then refused). */
export function getLogoStorage(): LogoStorage | null {
  const bucket = getStoreFilesBucket()
  return bucket ? bucketLogoStorage(bucket as unknown as BucketLike) : null
}
