import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CATALOG_BACKUP_KEY, CATALOG_KEY, createLocalCatalogRepository } from '~/data/local-catalog-repository'
import type { CatalogRepository } from '~/data/catalog-repository'
import { sampleCatalog } from '../../support/sample-catalog'
import { MESSAGES } from '#shared/catalog/validation'
import type { Catalog, ItemInput } from '#shared/catalog/types'
import { FakeStorage } from '../../support/fake-storage'

let storage: FakeStorage
let events: EventTarget
let ids: number

function repo(): CatalogRepository {
  return createLocalCatalogRepository({ storage, events, newId: () => `new-${++ids}` })
}

function storedCatalog(): Catalog {
  return JSON.parse(storage.values.get(CATALOG_KEY)!).data
}

/** Simulates another tab editing the stored catalog. */
function editInAnotherTab(change: (catalog: Catalog) => void) {
  const catalog = storedCatalog()
  change(catalog)
  storage.values.set(CATALOG_KEY, JSON.stringify({ version: 1, data: catalog }))
}

const glass: ItemInput = { name: 'Vidro temperado', pricingUnit: 'perSquareMeter', priceCents: 30000 }

beforeEach(() => {
  storage = new FakeStorage()
  events = new EventTarget()
  ids = 0
  // Most tests start from the layout catalog; the app itself starts empty.
  storage.values.set(CATALOG_KEY, JSON.stringify({ version: 1, data: sampleCatalog() }))
})

const EMPTY: Catalog = { items: [], models: [] }

describe('load', () => {
  it('starts with an empty catalog on first use and stores it', async () => {
    storage.values.delete(CATALOG_KEY)
    const result = await repo().load()
    expect(result).toEqual({ status: 'empty', catalog: EMPTY })
    expect(storedCatalog()).toEqual(EMPTY)
  })

  it('never writes over a catalog saved by a newer app version', async () => {
    const raw = JSON.stringify({ version: 2, data: { from: 'a newer app' } })
    storage.values.set(CATALOG_KEY, raw)
    const repository = repo()
    expect(await repository.load()).toEqual({ status: 'newerVersion', catalog: EMPTY })
    expect(await repository.saveItem(glass)).toEqual({ ok: false, reason: 'savingDisabled' })
    expect(storage.values.get(CATALOG_KEY)).toBe(raw)
    expect(storage.values.has(CATALOG_BACKUP_KEY)).toBe(false)
  })

  it('reads what was saved before', async () => {
    await repo().saveItem(glass)
    const result = await repo().load()
    expect(result.status).toBe('ok')
    expect(result.catalog.items.at(-1)?.name).toBe('Vidro temperado')
  })

  it('backs up and resets unreadable data', async () => {
    storage.values.set(CATALOG_KEY, '{broken')
    const result = await repo().load()
    expect(result).toEqual({ status: 'reset', catalog: EMPTY })
    expect(storage.values.get(CATALOG_BACKUP_KEY)).toBe('{broken')
  })

  it('treats a model pointing to a missing item as unreadable', async () => {
    const catalog = sampleCatalog()
    catalog.items = catalog.items.filter(item => item.id !== 'item-roldanas')
    storage.values.set(CATALOG_KEY, JSON.stringify({ version: 1, data: catalog }))
    expect((await repo().load()).status).toBe('reset')
  })

  it.each([
    ['a negative price', (c: Catalog) => { c.items[0]!.priceCents = -1 }],
    ['an unknown unit', (c: Catalog) => { (c.items[0] as { pricingUnit: string }).pricingUnit = 'perKilo' }],
    ['a missing revision', (c: Catalog) => { delete (c.models[0] as { revision?: number }).revision }],
    ['duplicate ids', (c: Catalog) => { c.items[1]!.id = c.items[0]!.id }]
  ])('treats %s as unreadable', async (_label, corrupt) => {
    const catalog = sampleCatalog()
    corrupt(catalog)
    storage.values.set(CATALOG_KEY, JSON.stringify({ version: 1, data: catalog }))
    expect((await repo().load()).status).toBe('reset')
  })

  it('refuses every save when the backup could not be written', async () => {
    storage.values.set(CATALOG_KEY, '{broken')
    storage.failingKeys.add(CATALOG_BACKUP_KEY)
    const repository = repo()

    expect((await repository.load()).status).toBe('savingDisabled')
    expect(await repository.saveItem(glass)).toEqual({ ok: false, reason: 'savingDisabled' })
    expect(await repository.deleteItem({ id: 'item-puxador', revision: 1 })).toEqual({ ok: false, reason: 'savingDisabled' })
    expect(storage.values.get(CATALOG_KEY)).toBe('{broken')
  })
})

describe('stored data that breaks while the screen is open', () => {
  it('backs it up, empties the catalog and refuses the save instead of applying it', async () => {
    const repository = repo()
    await repository.load()
    storage.values.set(CATALOG_KEY, '{broken')

    expect(await repository.saveItem(glass)).toEqual({ ok: false, reason: 'dataReset' })
    expect(storage.values.get(CATALOG_BACKUP_KEY)).toBe('{broken')
    expect(storedCatalog()).toEqual(EMPTY)
  })

  it('reports dataReset for deletes and model saves too', async () => {
    const repository = repo()
    await repository.load()
    storage.values.set(CATALOG_KEY, '{broken')
    expect(await repository.deleteModel({ id: 'model-padrao', revision: 1 })).toEqual({ ok: false, reason: 'dataReset' })
    storage.values.set(CATALOG_KEY, '{broken again')
    expect(await repository.saveModel({ name: 'X', items: [{ itemId: 'item-puxador', quantity: 1 }] }))
      .toEqual({ ok: false, reason: 'dataReset' })
  })

  it('once saving is disabled, changes never touch storage, even if a backup became possible', async () => {
    storage.values.set(CATALOG_KEY, '{broken')
    storage.failingKeys.add(CATALOG_BACKUP_KEY)
    const repository = repo()
    await repository.load()
    storage.failingKeys.clear()

    expect(await repository.saveItem(glass)).toEqual({ ok: false, reason: 'savingDisabled' })
    expect(storage.values.get(CATALOG_KEY)).toBe('{broken')
    expect(storage.values.has(CATALOG_BACKUP_KEY)).toBe(false)
  })

  it('load lifts saving-disabled once the stored data is readable again', async () => {
    storage.values.set(CATALOG_KEY, '{broken')
    storage.failingKeys.add(CATALOG_BACKUP_KEY)
    const repository = repo()
    await repository.load()
    storage.values.set(CATALOG_KEY, JSON.stringify({ version: 1, data: sampleCatalog() }))

    expect((await repository.load()).status).toBe('ok')
    expect(await repository.saveItem(glass)).toMatchObject({ ok: true })
  })
})

describe('saveItem', () => {
  it('creates an item at revision 1 at the end of the list', async () => {
    const repository = repo()
    await repository.load()
    const result = await repository.saveItem({ ...glass, name: '  Vidro temperado  ' })

    expect(result).toEqual({ ok: true, value: { id: 'new-1', name: 'Vidro temperado', pricingUnit: 'perSquareMeter', priceCents: 30000, revision: 1 } })
    expect(storedCatalog().items.at(-1)?.id).toBe('new-1')
  })

  it('updates an item in place and increases its revision', async () => {
    const repository = repo()
    await repository.load()
    const result = await repository.saveItem({ name: 'Vidro A', pricingUnit: 'perSquareMeter', priceCents: 20000 }, { id: 'item-vidro-a', revision: 1 })

    expect(result).toMatchObject({ ok: true, value: { id: 'item-vidro-a', priceCents: 20000, revision: 2 } })
    expect(storedCatalog().items[0]).toMatchObject({ id: 'item-vidro-a', priceCents: 20000, revision: 2 })
  })

  it('returns field errors for invalid input', async () => {
    const repository = repo()
    await repository.load()
    expect(await repository.saveItem({ ...glass, name: 'vidro a' }))
      .toEqual({ ok: false, reason: 'invalid', errors: { name: MESSAGES.itemNameTaken } })
  })

  it('checks names against data saved by another tab', async () => {
    const repository = repo()
    await repository.load()
    editInAnotherTab((catalog) => {
      catalog.items.push({ id: 'other', name: 'Vidro temperado', pricingUnit: 'perUnit', priceCents: 1, revision: 1 })
    })
    expect(await repository.saveItem(glass)).toMatchObject({ ok: false, reason: 'invalid' })
  })

  it('refuses a stale save when another tab changed the item', async () => {
    const repository = repo()
    await repository.load()
    editInAnotherTab((catalog) => {
      catalog.items[0]!.priceCents = 1
      catalog.items[0]!.revision = 2
    })
    expect(await repository.saveItem({ name: 'Vidro A', pricingUnit: 'perSquareMeter', priceCents: 5 }, { id: 'item-vidro-a', revision: 1 }))
      .toEqual({ ok: false, reason: 'conflict' })
    expect(storedCatalog().items[0]!.priceCents).toBe(1)
  })

  it('refuses saving an item deleted in another tab', async () => {
    const repository = repo()
    await repository.load()
    editInAnotherTab((catalog) => {
      catalog.items = catalog.items.filter(item => item.id !== 'item-puxador')
    })
    expect(await repository.saveItem({ name: 'Puxador', pricingUnit: 'perUnit', priceCents: 1 }, { id: 'item-puxador', revision: 1 }))
      .toEqual({ ok: false, reason: 'notFound' })
  })

  it('refuses changing the unit of an item used by a model', async () => {
    const repository = repo()
    await repository.load()
    expect(await repository.saveItem({ name: 'Vidro A', pricingUnit: 'perUnit', priceCents: 18000 }, { id: 'item-vidro-a', revision: 1 }))
      .toEqual({ ok: false, reason: 'unitLocked', models: ['Janela Padrão', 'Janela Versolik', 'Janela Stanley', 'Janela Stanley com tela'] })
  })

  it('checks the unit rule against data saved by another tab', async () => {
    const repository = repo()
    await repository.load()
    editInAnotherTab((catalog) => {
      catalog.models.push({ id: 'm', name: 'Com puxador', items: [{ itemId: 'item-puxador', quantity: 1 }], revision: 1 })
    })
    expect(await repository.saveItem({ name: 'Puxador', pricingUnit: 'perSquareMeter', priceCents: 1800 }, { id: 'item-puxador', revision: 1 }))
      .toMatchObject({ ok: false, reason: 'unitLocked' })
  })

  it('changes only the saved record and keeps other tabs\' changes', async () => {
    const repository = repo()
    await repository.load()
    editInAnotherTab((catalog) => {
      catalog.items[1]!.priceCents = 99
      catalog.items[1]!.revision = 2
    })
    await repository.saveItem(glass)
    expect(storedCatalog().items[1]).toMatchObject({ priceCents: 99, revision: 2 })
  })

  it('reports a failed write', async () => {
    const repository = repo()
    await repository.load()
    storage.failAllWrites = true
    expect(await repository.saveItem(glass)).toEqual({ ok: false, reason: 'saveFailed' })
  })
})

describe('deleteItem', () => {
  it('deletes an unused item', async () => {
    const repository = repo()
    await repository.load()
    expect(await repository.deleteItem({ id: 'item-puxador', revision: 1 })).toEqual({ ok: true, value: undefined })
    expect(storedCatalog().items.some(item => item.id === 'item-puxador')).toBe(false)
  })

  it('refuses deleting an item used by models and names them', async () => {
    const repository = repo()
    await repository.load()
    expect(await repository.deleteItem({ id: 'item-roldanas', revision: 1 }))
      .toEqual({ ok: false, reason: 'inUse', models: ['Janela Stanley', 'Janela Stanley com tela'] })
  })

  it('checks usage against data saved by another tab', async () => {
    const repository = repo()
    await repository.load()
    editInAnotherTab((catalog) => {
      catalog.models.push({ id: 'm', name: 'Com puxador', items: [{ itemId: 'item-puxador', quantity: 1 }], revision: 1 })
    })
    expect(await repository.deleteItem({ id: 'item-puxador', revision: 1 }))
      .toEqual({ ok: false, reason: 'inUse', models: ['Com puxador'] })
  })

  it('refuses a stale delete and a delete of a missing item', async () => {
    const repository = repo()
    await repository.load()
    expect(await repository.deleteItem({ id: 'item-puxador', revision: 7 })).toEqual({ ok: false, reason: 'conflict' })
    expect(await repository.deleteItem({ id: 'nope', revision: 1 })).toEqual({ ok: false, reason: 'notFound' })
  })
})

describe('saveModel and deleteModel', () => {
  const input = { name: 'Janela nova', items: [{ itemId: 'item-vidro-b', quantity: 1 }, { itemId: 'item-puxador', quantity: 2 }] }

  it('creates and updates a model', async () => {
    const repository = repo()
    await repository.load()
    const created = await repository.saveModel(input)
    expect(created).toEqual({ ok: true, value: { id: 'new-1', ...input, revision: 1 } })

    const updated = await repository.saveModel({ ...input, fixedPriceCents: 150000 }, { id: 'new-1', revision: 1 })
    expect(updated).toEqual({ ok: true, value: { id: 'new-1', ...input, fixedPriceCents: 150000, revision: 2 } })
  })

  it('removes a cleared fixed price', async () => {
    const repository = repo()
    await repository.load()
    await repository.saveModel({ ...input, fixedPriceCents: 1000 })
    const result = await repository.saveModel({ ...input, fixedPriceCents: undefined }, { id: 'new-1', revision: 1 })
    expect(result.ok && 'fixedPriceCents' in result.value).toBe(false)
  })

  it('validates against the latest stored catalog', async () => {
    const repository = repo()
    await repository.load()
    editInAnotherTab((catalog) => {
      catalog.items = catalog.items.filter(item => item.id !== 'item-puxador')
    })
    expect(await repository.saveModel(input)).toEqual({ ok: false, reason: 'invalid', errors: { items: MESSAGES.modelItemUnknown } })
  })

  it('refuses stale model saves and deletes', async () => {
    const repository = repo()
    await repository.load()
    editInAnotherTab((catalog) => {
      catalog.models[0]!.revision = 2
    })
    const padrao = sampleCatalog().models[0]!
    expect(await repository.saveModel(padrao, { id: padrao.id, revision: 1 })).toEqual({ ok: false, reason: 'conflict' })
    expect(await repository.deleteModel({ id: padrao.id, revision: 1 })).toEqual({ ok: false, reason: 'conflict' })
  })

  it('deletes a model', async () => {
    const repository = repo()
    await repository.load()
    expect(await repository.deleteModel({ id: 'model-padrao', revision: 1 })).toEqual({ ok: true, value: undefined })
    expect(storedCatalog().models.map(model => model.id)).not.toContain('model-padrao')
  })
})

describe('onExternalChange', () => {
  it('calls back when another tab changes the catalog key, until unsubscribed', () => {
    const callback = vi.fn()
    const stop = repo().onExternalChange(callback)

    events.dispatchEvent(Object.assign(new Event('storage'), { key: 'other' }))
    events.dispatchEvent(Object.assign(new Event('storage'), { key: CATALOG_KEY }))
    stop()
    events.dispatchEvent(Object.assign(new Event('storage'), { key: CATALOG_KEY }))

    expect(callback).toHaveBeenCalledTimes(1)
  })

  it('tells an update, a reset (backup written) and a cleared storage apart', () => {
    const callback = vi.fn()
    repo().onExternalChange(callback)

    events.dispatchEvent(Object.assign(new Event('storage'), { key: CATALOG_KEY }))
    events.dispatchEvent(Object.assign(new Event('storage'), { key: CATALOG_BACKUP_KEY }))
    events.dispatchEvent(Object.assign(new Event('storage'), { key: null }))

    expect(callback.mock.calls).toEqual([['updated'], ['reset'], ['cleared']])
  })
})
