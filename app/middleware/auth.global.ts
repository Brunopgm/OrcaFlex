/**
 * Every page but /login needs a signed-in user. Signed-out visitors go to /login, which brings them
 * back afterwards; signed-in visitors of /login go on to the app. Then each person may open only the
 * pages their access allows (platform admin, store admin or employee, nobody: ADR 0007,
 * `utils/access-route.ts`). This only guides the screens: the server checks every /api request.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const { user, waitUntilReady } = useAuth()
  await waitUntilReady()

  if (to.path === '/login') {
    if (user.value) return navigateTo(safeReturnPath(to.query.redirect))
    return
  }
  if (!user.value) {
    return navigateTo({ path: '/login', query: { redirect: to.fullPath } })
  }

  const { me, ensureLoaded } = useAccount()
  await ensureLoaded()
  const target = routeFor(me.value, to.path)
  if (target) return navigateTo(target)
})
