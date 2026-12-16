import type { Me } from '#shared/access/types'
import type { MeLoad } from '~/data/account-repository'

/** How the last `GET /api/me` went: `idle` before the first one. */
export type AccountStatus = 'idle' | MeLoad['status']

/**
 * Who the signed-in person is to OrcaFlex (platform admin, store member, nobody), from
 * `GET /api/me` (ADR 0007). Loaded by the route guard after sign-in, and again when the tab
 * becomes visible, so a role change or removal reroutes the screens. The server enforces access
 * on every request; this only guides navigation.
 */
export function useAccount() {
  const nuxtApp = useNuxtApp()
  const me = useState<Me | null>('account-me', () => null)
  const status = useState<AccountStatus>('account-status', () => 'idle')
  const watching = useState('account-watching', () => false)

  async function refresh(): Promise<void> {
    const result = await nuxtApp.$accountRepository.me()
    status.value = result.status
    me.value = result.status === 'ok' ? result.me : null
  }

  /** Loads `me` once; later calls reuse it. */
  async function ensureLoaded(): Promise<void> {
    if (status.value === 'idle') await refresh()
    if (!watching.value) {
      watching.value = true
      onTabVisible(async () => {
        await refresh()
        const target = routeFor(me.value, useRoute().path)
        if (target) await leaveTo(target)
      })
    }
  }

  /**
   * The person lost access to what is on screen (removed, store suspended, role changed): erase
   * the quote being built on this device (it can hold a customer's details) and start over from
   * where they may go now, with nothing of the store left in memory.
   */
  async function lostAccess(): Promise<void> {
    await nuxtApp.$draftStore.erase()
    reloadNuxtApp({ path: '/acesso', force: true })
  }

  /** Store pages leaving a store page lose their data with a reload; other moves just navigate. */
  async function leaveTo(path: string): Promise<void> {
    const onStorePage = ['/orcamentos', '/cadastros', '/equipe'].includes(useRoute().path)
    if (onStorePage && me.value?.kind !== 'member') return lostAccess()
    await navigateTo(path)
  }

  return { me, status, refresh, ensureLoaded, lostAccess }
}
