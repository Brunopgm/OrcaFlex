# Architecture overview

| Layer | Location | Notes |
|---|---|---|
| Pages and components | `app/` | Vue 3 `<script setup>` + TypeScript, Nuxt UI. Browser-rendered (`ssr: false`). UI text in pt-BR. |
| Domain logic | `shared/` (planned) | Pure TypeScript (pricing, name/phone filter). No Vue or Nuxt imports. |
| Data access | `app/` repository interface (planned) | Phase 1: `localStorage` implementation with a schema version (ADR 0002). Later: calls to `server/api`. |
| API | `server/api/` (Firebase phase) | Nuxt server routes with the Firebase Admin SDK (ADR 0001). |
| Tests | `test/unit`, `test/nuxt`, `test/e2e` | Vitest (node), Vitest (Nuxt environment), Playwright (phone 390 px, tablet 820 px, desktop 1280 px). |

Rules:

- Money in integer cents; measurements in integer centimetres.
- Business logic stays out of components.
- Never render user-entered content as HTML (no `v-html` with user data).
- Server-only secrets stay in private runtime config; never in `app/`. Create `.env.example` (no values) with the first environment variable.
- Customer personal data: fictitious only in tests and fixtures; never logged.

## Known limitations

- `npm audit` (2026-12-12): 14 transitive issues (13 moderate, 1 high in `tar`). 9 come through Nuxt's build tooling (nuxt, @nuxt/nitro-server, @nuxt/nitro-v3-server, @nuxt/vite-builder, @nuxt/vite-server, nitropack, archiver → readdir-glob → minimatch, and `tar` via nitropack → @vercel/nft → @mapbox/node-pre-gyp), 5 through `@vue/test-utils` (test-only: js-beautify → editorconfig/glob/minimatch); `minimatch` is shared. Build/test-time exposure, not app runtime. `npm audit fix --dry-run` changes no packages even though npm labels `tar`, `@nuxt/vite-builder` and `@nuxt/vite-server` "fix available"; the remaining fixes need `--force`. Do not run `npm audit fix --force` (it downgrades Nuxt). Re-check on every Nuxt update.
- `@nuxt/ui` requires 17 `@tiptap/*` peer packages; they are not in the client bundle (checked on the minimal app).
- E2E runs on Chromium only; the phone project uses the iPhone 13 profile (390 px) on Chromium, so real Safari/WebKit is not covered.
- `robots.txt` blocks crawling and pages send `noindex`. A crawler blocked by `robots.txt` never fetches the page, so it never sees `noindex`, and the URL can still be listed from external links. When hosting is chosen, decide between allowing crawling with an `X-Robots-Tag: noindex` header, or keeping `Disallow: /` and accepting this limitation.

See `docs/business/spec.md` for the business rules and `docs/decisions/` for decisions.
