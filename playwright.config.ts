import { defineConfig, devices } from '@playwright/test'

// Tests run against a production build on its own port, so a running dev server is never reused.
// The server and the browser use the Firestore and Auth emulators (project demo-orcaflex), never a
// real Firebase project; the emulators need Java 21+ (Firestore).
const port = 3100
// 127.0.0.1, not localhost: the Auth emulator's Google popup does not finish signing in for a
// page served from localhost (checked 2026-12-15), while it does for 127.0.0.1.
const baseURL = `http://127.0.0.1:${port}`
const emulatorEnv = {
  NUXT_FIREBASE_PROJECT_ID: 'demo-orcaflex',
  NUXT_PLATFORM_ADMIN_EMAIL: 'plataforma.teste@example.com',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
  NUXT_PUBLIC_FIREBASE_API_KEY: 'demo-key',
  NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo-orcaflex.firebaseapp.com',
  NUXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-orcaflex',
  NUXT_PUBLIC_FIREBASE_APP_ID: 'demo-app',
  NUXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099'
}

// Every screen must work on phone, tablet and desktop (see docs/business/spec.md).
export default defineConfig({
  testDir: './test/e2e',
  // One shared emulator database: tests run one at a time and reset it first (helpers/test.ts).
  fullyParallel: false,
  workers: 1,
  globalSetup: './test/e2e/helpers/global-setup.ts',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  },
  projects: [
    { name: 'phone', use: { ...devices['iPhone 13'], browserName: 'chromium' } }, // 390 px
    { name: 'tablet', use: { ...devices['Desktop Chrome'], viewport: { width: 820, height: 1180 }, hasTouch: true } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } }
  ],
  webServer: [
    {
      command: 'npx firebase emulators:start --only firestore,auth --project demo-orcaflex',
      port: 8080,
      reuseExistingServer: false,
      timeout: 120_000
    },
    {
      command: `npm run build && PORT=${port} node .output/server/index.mjs`,
      url: baseURL,
      env: emulatorEnv,
      reuseExistingServer: false,
      timeout: 300_000
    }
  ]
})
