// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@nuxt/eslint', '@nuxt/test-utils/module'],
  // Private quoting tool: no SEO need, so pages render in the browser (SPA).
  // From the Firebase phase on, server routes under server/api run on the Nuxt server.
  ssr: false,
  css: ['~/assets/css/main.css'],
  // The approved layout is light only.
  ui: { colorMode: false },
  // Icons ship with the app: nothing is fetched from api.iconify.design (Red Team S1), so no
  // request leaves the browser and icons work offline. Icons named in our .vue/.ts files are
  // found by the scan; Nuxt UI's own icons (app.config defaults) are listed below.
  icon: {
    provider: 'none',
    fallbackToApi: false,
    clientBundle: {
      scan: { globInclude: ['app/**/*.{vue,ts}'] },
      icons: [
        'lucide:arrow-down', 'lucide:arrow-left', 'lucide:arrow-right', 'lucide:arrow-up', 'lucide:arrow-up-right',
        'lucide:check', 'lucide:chevron-down', 'lucide:chevron-left', 'lucide:chevron-right', 'lucide:chevron-up',
        'lucide:chevrons-left', 'lucide:chevrons-right', 'lucide:circle-alert', 'lucide:circle-check', 'lucide:circle-x',
        'lucide:copy', 'lucide:copy-check', 'lucide:ellipsis', 'lucide:eye', 'lucide:eye-off', 'lucide:file',
        'lucide:folder', 'lucide:folder-open', 'lucide:grip-vertical', 'lucide:hash', 'lucide:info', 'lucide:lightbulb',
        'lucide:loader-circle', 'lucide:menu', 'lucide:minus', 'lucide:monitor', 'lucide:moon', 'lucide:panel-left-close',
        'lucide:panel-left-open', 'lucide:pencil', 'lucide:plus', 'lucide:rotate-ccw', 'lucide:search', 'lucide:square',
        'lucide:star', 'lucide:sun', 'lucide:terminal', 'lucide:trash', 'lucide:triangle-alert', 'lucide:upload', 'lucide:x'
      ]
    }
  },
  // The quotes screen is the app's home. Node server only (dev, E2E); Firebase Hosting has the
  // same redirect in firebase.json (ADR 0003).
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
