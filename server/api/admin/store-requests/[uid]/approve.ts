import { methodNotAllowed } from '../../../../http'

/** Other methods on this path: JSON 405 (server/http.ts). */
export default defineEventHandler(methodNotAllowed)
