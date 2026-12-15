# 0005 — Screens on the API, with Google login

- Status: accepted
- Date: 2026-12-15
- Supersedes: `0002-phase-1-local-storage.md` (catalog and saved quotes), `0003-phase-1-static-hosting.md`
- Completes: `0004-firebase-app-hosting.md`
- Spec: `docs/features/03c-screens-on-api-and-login.md`

## Context

The catalog and quotes API (steps 3b, 3d) run on Firestore, but the screens still kept their data in each browser's `localStorage`, and the API answered anyone. The app is not published to end users yet, and the phase-1 data was beta data that users know will be lost.

## Decision

- The screens use `server/api` through HTTP implementations of `CatalogRepository` and `QuoteRepository`. No switch back to `localStorage`; the local repositories are removed and the old keys deleted from the browser. Phase-1 data is not imported; quote numbers restart on the server.
- The quote being built (draft) stays in `localStorage`, per device, and is cleared on "Sair".
- Login with **Firebase Authentication, Google provider only** (popup). The browser sends the Firebase ID token as `Authorization: Bearer` on every `/api` request; server middleware verifies it with the Admin SDK and answers `401` otherwise. Firestore rules stay deny-all.
- **Any Google account may sign in** (decided 2026-12-15); everyone shares one catalog and one set of quotes. Users, roles and permissions come in step 7.
- The static Hosting deploy and its workflows are retired; security headers are served by the Nuxt server (`routeRules`).

## Consequences

- **Accepted risk:** anyone with a Google account can read every saved quote (customer personal data). Until step 7 limits access, Firestore holds fictitious data only, the app runs on the emulators and `orca-flex-dev` only, and nothing is deployed to `orca-flex`.
- Lists refresh after each change made here and when the tab becomes visible again; there are no real-time updates. Stale saves are still refused by the revision check.
- The app now talks to Google sign-in and Firebase Auth endpoints. The Firebase web config is public by design.
- E2E tests run against the Firestore and Auth emulators, one at a time (shared database), and need Java 21+.
- Manual setup per Firebase project: enable the Google provider and add the App Hosting domain to "Authorized domains".
