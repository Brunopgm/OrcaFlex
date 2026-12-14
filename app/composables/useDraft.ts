import { emptyDraft } from '#shared/quotes/parse'
import type { Draft } from '#shared/quotes/types'
import type { DraftWriteResult } from '~/data/draft-store'
import type { StorageStatus } from '~/data/storage-status'

/**
 * The quote being built in this tab. Read from storage once when the app opens, then written
 * on every change; other tabs' changes are never pulled in (one shared draft, last write wins).
 */
export function useDraft() {
  const store = useNuxtApp().$draftStore
  const draft = useState<Draft>('draft', emptyDraft)
  /** False until the stored draft was read, so it is never overwritten before that. */
  const ready = useState('draft-ready', () => false)
  /** Shown when the latest change could not be kept in this browser (non-blocking). */
  const writeFailed = useState('draft-write-failed', () => false)
  const statuses = useStorageStatus()
  const loadStatus = computed<StorageStatus>({
    get: () => statuses.value.draft,
    set: (value) => { statuses.value.draft = value }
  })
  const started = useState('draft-started', () => false)

  function afterWrite(result: DraftWriteResult) {
    writeFailed.value = result === 'saveFailed'
    if (result === 'savingDisabled' && loadStatus.value !== 'newerVersion') loadStatus.value = 'savingDisabled'
    else if (result === 'reset') loadStatus.value = 'reset'
  }

  /** Returns false when the stored draft could not be cleared (it would come back on reload). */
  async function clear(): Promise<boolean> {
    draft.value = emptyDraft()
    const result = await store.clear()
    afterWrite(result)
    return result === 'ok' || result === 'reset'
  }

  if (!started.value) {
    started.value = true
    store.load().then((result) => {
      draft.value = result.draft
      loadStatus.value = result.status
      ready.value = true
      watch(draft, async (value) => {
        afterWrite(await store.save(toRaw(value)))
      }, { deep: true })
    })
  }

  return { draft, ready, writeFailed, loadStatus, clear }
}
