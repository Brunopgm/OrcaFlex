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
      return me.store.role === 'admin' ? [...STORE_PAGES, '/equipe'] : STORE_PAGES
    case 'none':
      if (!me.request) return ['/cadastro-loja']
      return me.request.status === 'rejected' ? ['/acesso', '/cadastro-loja'] : ['/acesso']
  }
}

/** Where a person lands after signing in. */
export function homeFor(me: Me | null): string {
  return allowedPages(me)[0]!
}

/** Where to send someone opening `path`, or undefined when they may stay. `null`: access unknown. */
export function routeFor(me: Me | null, path: string): string | undefined {
  const normalised = (path.replace(/\/+$/, '') || '/').toLowerCase()
  return allowedPages(me).includes(normalised) ? undefined : homeFor(me)
}
