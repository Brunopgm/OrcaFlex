import { getQuery } from 'h3'
import { HISTORY_ENTITIES, type HistoryEntity } from '#shared/history/types'
import { failure } from '../../http'
import { withStore } from '../../access/guards'
import { parseRecordId } from '../../catalog/request'
import { loadHistory } from '../../history/firestore-history'

/**
 * GET /api/history?entity=quote|item|model&id=<recordId> → 200 { entries } (newest first).
 * Any member of an active store; only that store's history. Actors' emails are never returned.
 */
export default defineEventHandler((event) => {
  const query = getQuery(event)
  const entity = HISTORY_ENTITIES.includes(query.entity as HistoryEntity) ? query.entity as HistoryEntity : null
  const id = parseRecordId(query.id)
  return withStore(event, async (db, { storeId }) => {
    if (!entity || !id.ok) return failure('badRequest')
    return { status: 200, body: { entries: await loadHistory(db, storeId, entity, id.value) } }
  })
})
