import { describe, expect, it } from 'vitest'
import { itemChanges, modelChanges, quoteChanges } from '#shared/history/diff'
import { actionLabel, changeLabel } from '#shared/history/format'
import { parseHistoryReply, parseStoredHistoryEntry, publicHistoryEntry } from '#shared/history/parse'
import type { Item, Model } from '#shared/catalog/types'
import type { Quote } from '#shared/quotes/types'
import { padraoLine } from '../quotes/fixtures'

// Fictitious data only.

const item: Item = { id: 'i1', name: 'Vidro 8mm', pricingUnit: 'perSquareMeter', priceCents: 12000, revision: 1 }
const roldana: Item = { id: 'i2', name: 'Roldana', pricingUnit: 'perUnit', priceCents: 500, revision: 1 }

function quote(overrides: Partial<Quote> = {}): Quote {
  const line = padraoLine()
  return {
    id: 'q1',
    number: 7,
    createdAt: '2026-12-16T10:00:00.000Z',
    customer: { name: 'Maria Teste', phone: '11900000001' },
    lines: [line],
    totalCents: 58600,
    revision: 1,
    ...overrides
  }
}

describe('itemChanges', () => {
  it('lists every value on create', () => {
    expect(itemChanges(undefined, item)).toEqual([
      { kind: 'field', field: 'name', from: null, to: 'Vidro 8mm' },
      { kind: 'field', field: 'pricingUnit', from: null, to: 'perSquareMeter' },
      { kind: 'field', field: 'priceCents', from: null, to: 12000 }
    ])
  })

  it('lists only what changed on edit', () => {
    expect(itemChanges(item, { ...item, priceCents: 13500, revision: 2 })).toEqual([
      { kind: 'field', field: 'priceCents', from: 12000, to: 13500 }
    ])
    expect(itemChanges(item, { ...item, revision: 2 })).toEqual([])
  })
})

describe('modelChanges', () => {
  const model: Model = { id: 'm1', name: 'Janela', items: [{ itemId: 'i1', quantity: 1 }, { itemId: 'i2', quantity: 4 }], revision: 1 }

  it('names items from the catalog and reports added, removed and quantity changes', () => {
    const after: Model = { ...model, fixedPriceCents: 50000, items: [{ itemId: 'i2', quantity: 6 }, { itemId: 'gone', quantity: 1 }], revision: 2 }
    expect(modelChanges(model, after, [item, roldana])).toEqual([
      { kind: 'field', field: 'fixedPriceCents', from: null, to: 50000 },
      { kind: 'partRemoved', name: 'Vidro 8mm', quantity: 1 },
      { kind: 'partChanged', name: 'Roldana', field: 'quantity', from: 4, to: 6 },
      { kind: 'partAdded', name: 'Item removido', quantity: 1 }
    ])
  })
})

describe('quoteChanges', () => {
  it('records customer changes by field name only, never the values', () => {
    const before = quote()
    const after = quote({ customer: { name: 'Maria Teste', phone: '11900000002', email: 'maria@example.com' } })
    const changes = quoteChanges(before, after)
    expect(changes).toEqual([{ kind: 'customer', field: 'phone' }, { kind: 'customer', field: 'email' }])
    expect(JSON.stringify(changes)).not.toContain('11900000002')
    expect(JSON.stringify(changes)).not.toContain('maria@example.com')
  })

  it('reports total, measurement and line changes', () => {
    const before = quote()
    const kept = before.lines[0]!
    const line = { ...kept, items: kept.items.map((item, at) => at === 0 ? { ...item, widthCm: 110, quantity: 2 } : item) }
    const added = padraoLine('line-2')
    const changes = quoteChanges(before, { customer: before.customer, lines: [line, added], totalCents: 99900 })
    const glass = `${line.name} · ${line.items[0]!.name}`
    expect(changes).toEqual([
      { kind: 'field', field: 'totalCents', from: 58600, to: 99900 },
      { kind: 'partAdded', name: added.name, quantity: 2 },
      { kind: 'partChanged', name: glass, field: 'quantity', from: 1, to: 2 },
      { kind: 'partChanged', name: glass, field: 'widthCm', from: 100, to: 110 }
    ])
  })

  it('on create, lists the total and the products', () => {
    const created = quote()
    expect(quoteChanges(undefined, created)).toEqual([
      { kind: 'field', field: 'totalCents', from: null, to: 58600 },
      { kind: 'partAdded', name: created.lines[0]!.name, quantity: 2 }
    ])
  })
})

describe('format', () => {
  it('writes pt-BR lines', () => {
    expect(changeLabel({ kind: 'field', field: 'priceCents', from: 12000, to: 13500 })).toBe('Preço: R$ 120,00 → R$ 135,00')
    expect(changeLabel({ kind: 'field', field: 'name', from: null, to: 'Vidro' })).toBe('Nome: "Vidro"')
    expect(changeLabel({ kind: 'field', field: 'pricingUnit', from: 'perUnit', to: 'perSquareMeter' })).toBe('Unidade: Por unidade → Por m²')
    expect(changeLabel({ kind: 'field', field: 'fixedPriceCents', from: 100, to: null })).toBe('Preço fixo: R$ 1,00 → —')
    expect(changeLabel({ kind: 'customer', field: 'phone' })).toBe('Telefone do cliente alterado')
    expect(changeLabel({ kind: 'partAdded', name: 'Janela', quantity: 2 })).toBe('+ 2 × Janela')
    expect(changeLabel({ kind: 'partRemoved', name: 'Janela', quantity: 1 })).toBe('− 1 × Janela')
    expect(changeLabel({ kind: 'partChanged', name: 'Janela', field: 'widthCm', from: 90, to: 100 })).toBe('Janela: largura 0,90 m → 1,00 m')
    expect(changeLabel({ kind: 'partChanged', name: 'Janela', field: 'quantity', from: 1, to: 3 })).toBe('Janela: quantidade 1 → 3')
  })

  it('names the action, and an edit with no changes', () => {
    expect(actionLabel({ action: 'created', changes: [] })).toBe('Criou')
    expect(actionLabel({ action: 'deleted', changes: [] })).toBe('Excluiu')
    expect(actionLabel({ action: 'updated', changes: [] })).toBe('Salvou sem alterações')
  })
})

describe('parse', () => {
  const stored = {
    entity: 'item',
    entityId: 'i1',
    label: 'Vidro 8mm',
    action: 'updated',
    at: '2026-12-16T10:00:00.000Z',
    by: { email: 'Ana.Teste@Example.com', name: 'Ana Teste', role: 'admin' },
    changes: [{ kind: 'field', field: 'priceCents', from: 1, to: 2 }]
  }

  it('reads a stored entry and returns it without the email', () => {
    const entry = parseStoredHistoryEntry(stored)!
    expect(entry.by.email).toBe('ana.teste@example.com')
    const shown = publicHistoryEntry('h1', entry)
    expect(shown.by).toEqual({ name: 'Ana Teste', role: 'admin' })
    expect(JSON.stringify(shown)).not.toContain('example.com')
  })

  it('falls back to the email when the account has no name', () => {
    const entry = parseStoredHistoryEntry({ ...stored, by: { email: 'ana@example.com', role: 'employee' } })!
    expect(publicHistoryEntry('h1', entry).by).toEqual({ name: 'ana@example.com', role: 'employee' })
  })

  it('refuses malformed entries and replies', () => {
    expect(parseStoredHistoryEntry({ ...stored, entity: 'store' })).toBeNull()
    expect(parseStoredHistoryEntry({ ...stored, changes: [{ kind: 'field', field: 'phone', from: null, to: '1' }] })).toBeNull()
    expect(parseHistoryReply({ entries: [{ ...stored, id: 'h1', by: { role: 'admin' } }] })).toBeNull() // by.name is required in replies
    expect(parseHistoryReply({ entries: [{ ...stored, id: 'h1', by: { name: 'Ana', role: 'admin' } }] })).toHaveLength(1)
    expect(parseHistoryReply({})).toBeNull()
  })
})
