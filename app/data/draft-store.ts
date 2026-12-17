import { emptyDraft, parseDraft } from '#shared/quotes/parse'
import type { Draft } from '#shared/quotes/types'
import { blocksSaving, readVersioned, writeVersioned } from './versioned-store'
import type { KeyValueStorage, ReadStatus, VersionedSchema } from './versioned-store'

export const DRAFT_KEY = 'orcaflex.draft'
export const DRAFT_BACKUP_KEY = 'orcaflex.draft.backup'

/**
 * The quote being built, kept in this browser between reloads. Local only: not part of the
 * future server API. One shared draft for every tab; the last write wins.
 */
export interface DraftStore {
  load(): Promise<{ status: ReadStatus, draft: Draft }>
  /** `reset`: saved, after backing up a stored draft that had become unreadable. */
  save(draft: Draft): Promise<DraftWriteResult>
  clear(): Promise<DraftWriteResult>
  /**
   * Removes the draft and its backup copy from this browser, whatever their state (used by "Sair":
   * both can hold a customer's personal data). False when the browser storage refused.
   */
  erase(): Promise<boolean>
}

export type DraftWriteResult = 'ok' | 'reset' | 'saveFailed' | 'savingDisabled'

const schema: VersionedSchema<Draft> = {
  key: DRAFT_KEY,
  backupKey: DRAFT_BACKUP_KEY,
  // v2 (step 9): each item has its own quantity and measures. v1 drafts (one width × length on
  // the line) are converted when read; see parseDraft.
  version: 2,
  initial: emptyDraft,
  parse: data => parseDraft(data)
}

export function createLocalDraftStore(options: { storage: KeyValueStorage }): DraftStore {
  const { storage } = options
  let savingDisabled = false

  /** Re-reads first so an unreadable stored draft is backed up before being replaced. */
  function write(draft: Draft): DraftWriteResult {
    if (savingDisabled) return 'savingDisabled'
    const before = readVersioned(storage, schema)
    if (blocksSaving(before.status)) {
      savingDisabled = true
      return 'savingDisabled'
    }
    if (!writeVersioned(storage, schema, draft)) return 'saveFailed'
    return before.status === 'reset' ? 'reset' : 'ok'
  }

  return {
    async load() {
      const result = readVersioned(storage, schema)
      savingDisabled = blocksSaving(result.status)
      return { status: result.status, draft: result.value }
    },
    async save(draft) {
      return write(draft)
    },
    async clear() {
      return write(emptyDraft())
    },
    async erase() {
      try {
        storage.removeItem(DRAFT_KEY)
        storage.removeItem(DRAFT_BACKUP_KEY)
        return true
      }
      catch {
        return false
      }
    }
  }
}
