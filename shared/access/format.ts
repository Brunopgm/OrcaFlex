import type { Role, StoreStatus } from './types'

const ROLE_LABELS: Record<Role, string> = { admin: 'Administrador', employee: 'Funcionário' }
const STATUS_LABELS: Record<StoreStatus, string> = { active: 'Ativa', suspended: 'Suspensa' }

export const roleLabel = (role: Role): string => ROLE_LABELS[role]
export const storeStatusLabel = (status: StoreStatus): string => STATUS_LABELS[status]
