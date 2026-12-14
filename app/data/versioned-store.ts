/** The subset of the Web Storage API used here (window.localStorage implements it). */
export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface VersionedSchema<T> {
  key: string
  /** Holds the single backup copy of unreadable data for `key`. */
  backupKey: string
  /** Current schema version written on every save. */
  version: number
  /** Value used on first use and after a reset. Must return a new object each call. */
  initial: () => T
  /**
   * Validates stored data (untrusted) and converts older known versions to the current shape.
   * Returns null when the data is unreadable.
   */
  parse: (data: unknown, version: number) => T | null
}

export type ReadStatus =
  /** Nothing was stored; the initial value was used. */
  | 'empty'
  | 'ok'
  /** Stored data was unreadable: it was backed up and the initial value was used. */
  | 'reset'
  /** Unreadable data could not be backed up (or storage is unavailable): saving must stay off. */
  | 'savingDisabled'
  /**
   * Saved by a newer app version (e.g. a tab still running an older copy): left untouched, and
   * saving must stay off so this app never writes over data it cannot read.
   */
  | 'newerVersion'

/** True when nothing may be written to the key until a later read finds readable data. */
export function blocksSaving(status: ReadStatus): boolean {
  return status === 'savingDisabled' || status === 'newerVersion'
}

export interface ReadResult<T> {
  status: ReadStatus
  value: T
}

/** Reads one versioned key, applying the backup-and-reset rules for unreadable data. */
export function readVersioned<T>(storage: KeyValueStorage, schema: VersionedSchema<T>): ReadResult<T> {
  let raw: string | null
  try {
    raw = storage.getItem(schema.key)
  }
  catch {
    return { status: 'savingDisabled', value: schema.initial() }
  }

  if (raw === null) {
    const value = schema.initial()
    writeVersioned(storage, schema, value)
    return { status: 'empty', value }
  }

  const value = decode(raw, schema)
  if (value === NEWER) return { status: 'newerVersion', value: schema.initial() }
  if (value !== null) return { status: 'ok', value }

  try {
    storage.setItem(schema.backupKey, raw)
  }
  catch {
    return { status: 'savingDisabled', value: schema.initial() }
  }

  const initial = schema.initial()
  writeVersioned(storage, schema, initial)
  return { status: 'reset', value: initial }
}

/** Writes the value under the current version. Returns false when storage refuses the write. */
export function writeVersioned<T>(storage: KeyValueStorage, schema: VersionedSchema<T>, value: T): boolean {
  try {
    storage.setItem(schema.key, JSON.stringify({ version: schema.version, data: value }))
    return true
  }
  catch {
    return false
  }
}

const NEWER = Symbol('newer version')

function decode<T>(raw: string, schema: VersionedSchema<T>): T | null | typeof NEWER {
  let envelope: unknown
  try {
    envelope = JSON.parse(raw)
  }
  catch {
    return null
  }

  if (typeof envelope !== 'object' || envelope === null) return null
  const { version, data } = envelope as { version?: unknown, data?: unknown }
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return null
  if (version > schema.version) return NEWER

  return schema.parse(data, version)
}
