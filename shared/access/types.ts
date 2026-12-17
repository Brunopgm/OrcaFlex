// Stores, members and store requests (docs/features/07-stores-and-roles.md, ADR 0007).
// Emails and names are personal data: shown as text only, never logged.

export const ROLES = ['admin', 'employee'] as const
/** `admin`: everything in the store + Equipe. `employee`: everything but Equipe. */
export type Role = typeof ROLES[number]

export const STORE_STATUSES = ['active', 'suspended'] as const
export type StoreStatus = typeof STORE_STATUSES[number]

export const REQUEST_STATUSES = ['pending', 'rejected'] as const
export type RequestStatus = typeof REQUEST_STATUSES[number]

/** A person in a store, keyed by their normalised email (`emailKey`). */
export interface Member {
  email: string
  /** Their Google name, once they have signed in. */
  name?: string
  role: Role
  addedAt: string
  revision: number
}

/** What a store admin sends to add a person. */
export interface MemberInput {
  email: string
  role: Role
}

/** A store as the platform admin sees it: never its catalog or quotes. */
export interface StoreSummary {
  id: string
  name: string
  status: StoreStatus
  createdAt: string
  revision: number
  adminEmails: string[]
}

/** A request to register a store; its id is the requester's Firebase uid. */
export interface StoreRequest {
  id: string
  storeName: string
  requesterEmail: string
  requesterName: string
  status: RequestStatus
  createdAt: string
}

export interface StoresOverview {
  requests: StoreRequest[]
  stores: StoreSummary[]
}

/** Who the signed-in person is to OrcaFlex (`GET /api/me`). */
export type Me =
  | { email: string, name: string, kind: 'platformAdmin' }
  | { email: string, name: string, kind: 'member', store: { name: string, role: Role, status: StoreStatus } }
  | { email: string, name: string, kind: 'none', request?: { storeName: string, status: RequestStatus } }
