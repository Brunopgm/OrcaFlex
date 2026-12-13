// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@nuxt/eslint', '@nuxt/test-utils/module'],
  // Private quoting tool: no SEO need, so pages render in the browser (SPA).
  // From the Firebase phase on, server routes under server/api run on the Nuxt server.
  ssr: false,
  css: ['~/assets/css/main.css'],
  // The approved layout is light only.
  ui: { colorMode: false },
  // The quotes screen is the app's home.
  routeRules: {
    '/': { redirect: { to: '/orcamentos', statusCode: 302 } }
  },
  app: {
    head: {
      htmlAttrs: { lang: 'pt-BR' },
      title: 'OrcaFlex',
      // Private tool: keep it out of search results.
      meta: [{ name: 'robots', content: 'noindex, nofollow' }]
    }
  },
  // Server-only settings (never sent to the browser). Overridden by environment
  // variables: NUXT_FIREBASE_PROJECT_ID. Credentials come from Application Default
  // Credentials (App Hosting service account, or GOOGLE_APPLICATION_CREDENTIALS locally),
  // and FIRESTORE_EMULATOR_HOST switches the Admin SDK to the emulator.
  runtimeConfig: {
    firebase: {
      projectId: ''
    }
  },
  compatibilityDate: '2025-07-15',
  // @nuxt/devtools is not installed; enabling it only shows an install prompt.
  devtools: { enabled: false }
})
