# 0003 — Phase 1 hosting on Firebase Hosting (static)

- Status: superseded by `0005-screens-on-api-and-google-login.md` (static Hosting retired; the app runs on App Hosting)
- Date: 2026-12-14
- Amends: `0001-nuxt-single-app.md` (phase 1 only)

## Context

ADR 0001 says hosting must run server code, because `server/api` (Firebase Admin SDK) runs on the Nuxt server. Phase 1 has no server code (ADR 0002): the app renders in the browser (`ssr: false`) and stores data in `localStorage`. The developer set up Firebase Hosting (project `orca-flex`) with GitHub Actions deploys.

## Decision

- Phase 1 is deployed as a **static site** on Firebase Hosting: `npm run generate` builds the SPA into `.output/public`, which `firebase.json` serves.
- `firebase.json`:
  - `/` redirects to `/orcamentos` (302). The `routeRules` redirect in `nuxt.config.ts` only works on the Node server (`npm run build`, dev and E2E), not on static hosting.
  - Unknown paths are rewritten to `/200.html` (Nuxt's SPA fallback); `trailingSlash: false`.
  - Headers on every response: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`. Hashed assets under `/_nuxt/` are cached for a year; HTML is `no-cache`, so a deploy is picked up at once.
- GitHub Actions (`.github/workflows/firebase-hosting-*.yml`) use Node 24 and `npm run generate`: a merge to `main` deploys to the live channel; a pull request from this repository deploys a preview channel. Both need the repository secret `FIREBASE_SERVICE_ACCOUNT_ORCA_FLEX`.

## Consequences

- When `server/api` arrives (Firebase phase), static hosting is no longer enough: ADR 0001 applies again (Firebase App Hosting, or Hosting with Cloud Functions/Cloud Run for the server).
- No full Content Security Policy yet: Nuxt writes an inline script whose content changes on every build (build ID), so `script-src` would need a per-build hash or `'unsafe-inline'`. Only `frame-ancestors` is set (Red Team S2, partly addressed).
- The deploy workflows do not run lint or tests; they rely on the checks run before merging.
