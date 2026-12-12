// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/ui', '@nuxt/eslint', '@nuxt/test-utils/module'],
  // Private quoting tool: no SEO need, so pages render in the browser (SPA).
  // From the Firebase phase on, server routes under server/api run on the Nuxt server.
  ssr: false,
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'pt-BR' },
      title: 'OrcaFlex',
      // Private tool: keep it out of search results.
      meta: [{ name: 'robots', content: 'noindex, nofollow' }]
    }
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true }
})
