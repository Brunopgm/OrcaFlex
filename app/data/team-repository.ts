import type { AccessResult } from '#shared/access/results'
import type { Member, MemberInput, Role } from '#shared/access/types'
import type { MemberErrors } from '#shared/access/validation'

/** How a load of an access screen went; `noStore` and `forbidden` mean the person lost access. */
export type AccessLoadStatus = 'ok' | 'unauthenticated' | 'serverError' | 'loadFailed' | 'noStore' | 'forbidden'

/**
 * Data-access interface for a store's team, served by `/api/team` (store admins only; step 7).
 * API contract: report any change. Members are identified by their normalised email.
 */
export interface TeamRepository {
  load(): Promise<{ status: AccessLoadStatus, members: Member[] }>
  addMember(input: MemberInput): Promise<AccessResult<Member, MemberErrors>>
  changeRole(email: string, role: Role, revision: number): Promise<AccessResult<Member>>
  removeMember(email: string, revision: number): Promise<AccessResult<undefined>>
}
