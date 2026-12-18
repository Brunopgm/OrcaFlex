import type { Me } from '#shared/access/types'

// Which pages each person may open (docs/features/07-stores-and-roles.md, "After signing in").
// Only guides the screens: the server checks every /api request itself.

const STORE_PAGES = ['/orcamentos', '/cadastros']

function allowedPages(me: Me | null): string[] {
  if (!me) return ['/acesso']
  switch (me.kind) {
    case 'platformAdmin':
      return ['/lojas']
    case 'member':
      if (me.store.status !== 'active') return ['/acesso']
      // Equipe and Dados da loja: store admins only (the server checks every write too).
      return me.store.role === 'admin' ? [...STORE_PAGES, '/equipe', '/loja'] : STORE_PAGES
    case 'none':
      if (!me.request) return ['/cadastro-loja']
      return me.request.status === 'rejected' ? ['/acesso', '/cadastro-loja'] : ['/acesso']
  }
}

/** Where a person lands after signing in. */
export function homeFor(me: Me | null): string {
  return allowedPages(me)[0]!
}

function normalise(path: string): string {
  return (path.replace(/\/+$/, '') || '/').toLowerCase()
}

/** Where to send someone opening `path`, or undefined when they may stay. `null`: access unknown. */
export function routeFor(me: Me | null, path: string): string | undefined {
  return allowedPages(me).includes(normalise(path)) ? undefined : homeFor(me)
}

/**
 * Whether someone on `path` must drop the store's data (the draft, loaded catalog and quotes):
 * they are on a store page and no longer belong to an active store (removed, suspended store,
 * access unknown). A role change within an active store keeps them.
 */
export function leavesStoreData(me: Me | null, path: string): boolean {
  const activeMember = me?.kind === 'member' && me.store.status === 'active'
  return !activeMember && [...STORE_PAGES, '/equipe', '/loja'].includes(normalise(path))
}
