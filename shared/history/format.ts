import { pricingUnitLabel } from '../catalog/format'
import type { PricingUnit } from '../catalog/types'
import { formatMeters } from '../quotes/measures'
import { formatBRL } from '../money'
import type { HistoryAction, HistoryChange, HistoryEntry, PartField, ValueField } from './types'

// pt-BR text for the "Alterações" panel (docs/features/08-permissions-and-history.md).

const ACTIONS: Record<HistoryAction, string> = { created: 'Criou', updated: 'Editou', deleted: 'Excluiu' }
const VALUE_LABELS: Record<ValueField, string> = {
  name: 'Nome',
  pricingUnit: 'Unidade',
  priceCents: 'Preço',
  fixedPriceCents: 'Preço fixo',
  totalCents: 'Total'
}
const CUSTOMER_LABELS = { name: 'Nome do cliente alterado', phone: 'Telefone do cliente alterado', email: 'E-mail do cliente alterado' }
const PART_LABELS: Record<PartField, string> = { quantity: 'quantidade', widthCm: 'largura', lengthCm: 'comprimento' }

/** "Criou", "Editou", "Excluiu", or "Salvou sem alterações" for an edit that changed nothing. */
export function actionLabel(entry: Pick<HistoryEntry, 'action' | 'changes'>): string {
  if (entry.action === 'updated' && entry.changes.length === 0) return 'Salvou sem alterações'
  return ACTIONS[entry.action]
}

function value(field: ValueField, raw: string | number | null): string {
  if (raw === null) return '—'
  if (typeof raw === 'number') return formatBRL(raw)
  return field === 'pricingUnit' ? pricingUnitLabel(raw as PricingUnit) : `"${raw}"`
}

function partValue(field: PartField, raw: number | null): string {
  if (raw === null) return '—'
  return field === 'quantity' ? String(raw) : `${formatMeters(raw)} m`
}

/** One line per change, e.g. "Preço: R$ 120,00 → R$ 135,00" or "+ 2 × Janela de correr". */
export function changeLabel(change: HistoryChange): string {
  switch (change.kind) {
    case 'field':
      return change.from === null
        ? `${VALUE_LABELS[change.field]}: ${value(change.field, change.to)}`
        : `${VALUE_LABELS[change.field]}: ${value(change.field, change.from)} → ${value(change.field, change.to)}`
    case 'customer':
      return CUSTOMER_LABELS[change.field]
    case 'partAdded':
      return `+ ${change.quantity} × ${change.name}`
    case 'partRemoved':
      return `− ${change.quantity} × ${change.name}`
    case 'partChanged':
      return `${change.name}: ${PART_LABELS[change.field]} ${partValue(change.field, change.from)} → ${partValue(change.field, change.to)}`
  }
}

/** "16/12/2026 15:10" in the browser's time zone. */
export function historyDateLabel(iso: string): string {
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
