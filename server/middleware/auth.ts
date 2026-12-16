import { getRequestHeader } from 'h3'
import { authenticate, requiresSignIn } from '../auth/verify'
import { failure, send } from '../http'
import { resolveAccess } from '../access/resolve'
import { FirestoreConfigError, getAdminAuth, getDb } from '../utils/firestore'
import { rememberVercelOidcToken } from '../utils/vercel-oidc'
import { describeError } from '../log'

/**
 * Every /api request needs a signed-in user (docs/features/03c-screens-on-api-and-login.md):
 * without a valid Firebase ID token from a verified Google account it ends here with 401, before
 * any route runs (the JSON 404/405 fallbacks included). Then the person's access (platform admin,
 * store member or nobody, ADR 0007) is read for the routes' guards. Pages and assets stay public;
 * the app's own route guard sends signed-out visitors to /login.
 */
export default defineEventHandler(async (event) => {
  if (!requiresSignIn(event.path)) return
  // On Vercel: the deployment's identity for Firestore access (ADR 0006). Never logged.
  rememberVercelOidcToken(getRequestHeader(event, 'x-vercel-oidc-token'))

  let verifier
  try {
    const auth = getAdminAuth()
    // true: also refuse revoked tokens and disabled accounts (one Auth lookup per request).
    verifier = (token: string) => auth.verifyIdToken(token, true)
  }
  catch (error) {
    if (!(error instanceof FirestoreConfigError)) throw error
    console.error('[api] not configured:', error.message)
    return send(event, failure('notConfigured'))
  }

  const user = await authenticate(getRequestHeader(event, 'authorization'), verifier)
  if (!user) return send(event, failure('unauthenticated'))
  event.context.user = user

  // Who may reach what (ADR 0007): read on every request, so removals apply at once.
  const { platformAdminEmail } = useRuntimeConfig(event)
  if (!platformAdminEmail?.trim()) {
    console.error('[api] not configured: NUXT_PLATFORM_ADMIN_EMAIL is not set.')
    return send(event, failure('notConfigured'))
  }
  try {
    event.context.access = await resolveAccess(getDb(), user, platformAdminEmail)
  }
  catch (error) {
    if (error instanceof FirestoreConfigError) {
      console.error('[api] not configured:', error.message)
      return send(event, failure('notConfigured'))
    }
    console.error('[access] lookup failed:', describeError(error))
    return send(event, failure('saveFailed'))
  }
})

declare module 'h3' {
  interface H3EventContext {
    /** Set by the auth middleware on every /api request that reaches a route. */
    user?: import('../auth/verify').AuthUser
    /** Set by the auth middleware next to `user`: what this person may reach (ADR 0007). */
    access?: import('../access/guards').Access
  }
}
