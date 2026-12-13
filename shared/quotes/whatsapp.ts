import { formatBRL } from '../money'
import { formatMeters } from './measures'
import { priceLine } from './pricing'
import type { Quote } from './types'

/** "12/12/2026" in the device's time zone. */
export function formatDateBR(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  return `${day}/${month}/${date.getFullYear()}`
}

/** Plain-text quote summary sent to the customer by WhatsApp. */
export function whatsappText(quote: Quote): string {
  const lines = quote.lines.map((line) => {
    const size = line.widthCm !== undefined && line.lengthCm !== undefined
      ? ` (${formatMeters(line.widthCm)} × ${formatMeters(line.lengthCm)} m)`
      : ''
    const subtotal = priceLine(line)?.subtotalCents ?? 0
    return `${line.quantity} × ${line.name}${size}: ${formatBRL(subtotal)}`
  })

  return [
    `Olá, ${quote.customer.name}! Segue o seu orçamento nº ${quote.number} (${formatDateBR(new Date(quote.createdAt))}):`,
    ...lines,
    `Total: ${formatBRL(quote.totalCents)}`
  ].join('\n')
}

/** wa.me link to the customer's phone (+55) with the summary filled in. */
export function whatsappLink(quote: Quote): string {
  return `https://wa.me/55${quote.customer.phone}?text=${encodeURIComponent(whatsappText(quote))}`
}
