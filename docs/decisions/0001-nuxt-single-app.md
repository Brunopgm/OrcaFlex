# 0001 — Nuxt as a single app (frontend + API)

- Status: accepted (phase-1 storage amended by `0002-phase-1-local-storage.md`)
- Date: 2026-12-12

## Context

OrcaFlex needs a UI now and a backend later (Firestore). The original plan was a Vue + Vite SPA with a separate backend to be decided.

## Decision

- Use **Nuxt 4** as the only application. Pages and API live in one repository and one deployment.
- Pages render in the browser (`ssr: false`): the app is a private tool with no SEO need.
- From the Firebase phase on, the backend is Nuxt server routes under `server/api`, and all data access goes through them. (Phase 1 storage: see `0002-phase-1-local-storage.md`.)
- When Firestore is added, server routes use the Firebase Admin SDK with credentials in private runtime config. Firestore rules deny direct client access.
- UI library: **Nuxt UI v4** (TJ default), with the `pt_br` locale.

## Consequences

- No separate backend project to build or deploy.
- Hosting must run server code (Firebase App Hosting, Cloud Functions, Vercel or similar); static hosting is not enough.
- No Firestore real-time listeners in the browser; not needed for this app.
- ~~In phase 1 the hardcoded data sits behind `server/api` in server memory.~~ Superseded by `0002-phase-1-local-storage.md`: phase 1 uses `localStorage` behind a data-access interface; `server/api` arrives with Firebase.
