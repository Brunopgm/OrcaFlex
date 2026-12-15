/**
 * Reloads server data whenever this tab becomes visible again, so lists changed by another person
 * or tab are current when the user comes back. Stale saves are still refused by the revision check.
 */
export function onTabVisible(reload: () => unknown): void {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') reload()
  })
}
