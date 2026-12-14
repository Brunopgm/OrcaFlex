import type { DataSet, StorageStatus } from '~/data/storage-status'

/** Latest storage state per data set, shared by the banners and the screens. */
export function useStorageStatus() {
  return useState<Record<DataSet, StorageStatus>>('storage-status', () => ({ catalog: 'loading', quotes: 'loading', draft: 'loading' }))
}
