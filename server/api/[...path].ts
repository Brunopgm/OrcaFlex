import { setResponseStatus } from 'h3'

/** Any other /api path or method: JSON 404 instead of the app's HTML page. */
export default defineEventHandler((event) => {
  setResponseStatus(event, 404)
  return { reason: 'notFound' }
})
