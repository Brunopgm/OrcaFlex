import { defineConfig, devices } from '@playwright/test'

// Tests run against a production build on its own port, so a running dev server is never reused.
const port = 3100
const baseURL = `http://localhost:${port}`

// Every screen must work on phone, tablet and desktop (see docs/business/spec.md).
export default defineConfig({
  testDir: './test/e2e',
  fullyParallel: true,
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
  webServer: {
    command: `npm run build && PORT=${port} node .output/server/index.mjs`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 300_000
  }
})
