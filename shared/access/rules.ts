import type { Member, Role } from './types'

/**
 * Why changing `targetEmail` to `newRole` (null: removing them) is refused, or undefined when it
 * is allowed. A store always keeps at least one admin.
 */
export function memberChangeFailure(team: readonly Member[], targetEmail: string, newRole: Role | null): 'lastAdmin' | undefined {
  const target = team.find(member => member.email === targetEmail)
  if (!target || target.role !== 'admin' || newRole === 'admin') return undefined
  const admins = team.filter(member => member.role === 'admin').length
  return admins <= 1 ? 'lastAdmin' : undefined
}
