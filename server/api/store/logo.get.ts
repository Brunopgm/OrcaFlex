import { withStore } from '../../access/guards'
import { loadProfile } from '../../store/firestore-profile'
import { logoDataUrl } from '../../store/logo'
import { getLogoStorage } from '../../store/logo-storage'

/** GET /api/store/logo → 200 { dataUrl } or 404 notFound (any member: PDFs need it). */
export default defineEventHandler(event =>
  withStore(event, async (db, { storeId }) => {
    const storage = getLogoStorage()
    if (!storage || !(await loadProfile(db, storeId)).hasLogo) return { status: 404, body: { reason: 'notFound' } }
    const logo = await storage.load(storeId)
    if (!logo) return { status: 404, body: { reason: 'notFound' } }
    return { status: 200, body: { dataUrl: logoDataUrl(logo) } }
  })
)
