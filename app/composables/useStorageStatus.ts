import type { DataStatuses } from '~/data/storage-status'

/** Latest state per data set, shared by the banners and the screens. */
export function useStorageStatus() {
  return useState<DataStatuses>('storage-status', () => ({ catalog: 'loading', quotes: 'loading', draft: 'loading' }))
}
