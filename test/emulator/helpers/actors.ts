import type { StoreAccess } from '../../../server/access/guards'

// Fictitious people for the store-level tests (ADR 0008): who a write runs as.

export function storeAccess(storeId: string, role: 'admin' | 'employee', email: string, name = 'Pessoa Teste'): StoreAccess {
  return { storeId, role, actor: { email, name, role } }
}
