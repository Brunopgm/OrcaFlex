/**
 * Every page but /login needs a signed-in user. Signed-out visitors go to /login, which brings them
 * back afterwards; signed-in visitors of /login go straight to the app. This only guides the
 * screens: the server checks the sign-in on every /api request.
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
})
