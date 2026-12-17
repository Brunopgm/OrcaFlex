import { priceLine, quoteTotal } from '#shared/quotes/pricing'
import type { Quote, QuoteLine } from '#shared/quotes/types'

// A fictitious quote for the PDF preview on "Dados da loja" (no real customer).

const lines: QuoteLine[] = [
  {
    id: 'exemplo-1',
    origin: { kind: 'custom' },
    name: 'Janela Padrão',
    quantity: 2,
    items: [
      { itemId: 'vidro', name: 'Vidro A', pricingUnit: 'perSquareMeter', priceCents: 18000, quantity: 1, widthCm: 100, lengthCm: 120 },
      { itemId: 'kit', name: 'Kit de instalação', pricingUnit: 'perUnit', priceCents: 4500, quantity: 1 },
      { itemId: 'fechadura', name: 'Fechadura', pricingUnit: 'perUnit', priceCents: 3200, quantity: 1 }
    ]
  },
  {
    id: 'exemplo-2',
    origin: { kind: 'custom' },
    name: 'Moldura sob medida',
    quantity: 1,
    items: [
      { itemId: 'perfil', name: 'Perfil de alumínio', pricingUnit: 'perMeter', priceCents: 3500, quantity: 2, lengthCm: 240 },
      { itemId: 'puxador', name: 'Puxador', pricingUnit: 'perUnit', priceCents: 1800, quantity: 2 }
    ]
  }
]

export function sampleQuote(now: Date = new Date()): Quote {
  const totalCents = quoteTotal(lines.map(line => priceLine(line)!.subtotalCents)).totalCents
  return {
    id: 'exemplo',
    number: 12,
    createdAt: now.toISOString(),
    customer: { name: 'Maria Souza', phone: '11900000001', email: 'maria.souza@example.com' },
    lines,
    totalCents,
    revision: 1
  }
}
