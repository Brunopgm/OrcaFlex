/**
 * What another tab did to one stored data set:
 * - `updated`: it saved a change;
 * - `reset`: it found the data unreadable, backed it up and started over;
 * - `cleared`: the whole browser storage was cleared (`localStorage.clear()`).
 */
export type ExternalChange = 'updated' | 'reset' | 'cleared'

/** Listens to `storage` events for one key and its backup key. Returns an unsubscribe function. */
export function onKeyChange(
  events: EventTarget,
  keys: { key: string, backupKey: string },
  callback: (change: ExternalChange) => void
): () => void {
  const listener = (event: Event) => {
    const { key } = event as StorageEvent
    if (key === keys.key) callback('updated')
    else if (key === keys.backupKey) callback('reset')
    else if (key === null) callback('cleared')
  }
  events.addEventListener('storage', listener)
  return () => events.removeEventListener('storage', listener)
}
