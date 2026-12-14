import type { KeyValueStorage } from '~/data/versioned-store'

/** In-memory stand-in for localStorage that can simulate failures. */
export class FakeStorage implements KeyValueStorage {
  readonly values = new Map<string, string>()
  /** Keys whose writes throw, like a full or blocked localStorage. */
  readonly failingKeys = new Set<string>()
  failAllWrites = false
  failReads = false

  getItem(key: string): string | null {
    if (this.failReads) throw new Error('SecurityError')
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string): void {
    if (this.failAllWrites || this.failingKeys.has(key)) throw new Error('QuotaExceededError')
    this.values.set(key, value)
  }

  removeItem(key: string): void {
    this.values.delete(key)
  }
}
