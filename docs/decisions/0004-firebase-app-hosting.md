# 0004 — Firebase: Firestore with App Hosting

- Status: accepted; hosting part superseded by `0006-vercel-hosting.md` (Firestore, rules and projects unchanged)
- Date: 2026-12-13
- Completes: `0001-nuxt-single-app.md` (hosting was left undecided)
- Follows: `0003-phase-1-static-hosting.md` (phase 1 stays on static Firebase Hosting; this decision applies once `server/api` exists)

## Context

ADR 0001 keeps one Nuxt app whose `server/api` routes are the backend, so hosting must run server code; static hosting is not enough. The business spec already chose Firestore, accessed only from server routes with the Firebase Admin SDK.

## Decision

- Host on **Firebase App Hosting**, which builds the Nuxt app and runs its server on Cloud Run. No separate backend server.
- **Cloud Firestore**, Standard edition, `(default)` database in `southamerica-east1`, created in production mode; `firebase/firestore.rules` denies all client access and is versioned in the repo.
- The Admin SDK uses **Application Default Credentials** (the App Hosting service account). No service-account key in the repo or in environment variables on the host.
- Local development uses the Firestore emulator with the `demo-orcaflex` project ID.
- Two real projects (decided 2026-12-14): `orca-flex-dev` for development and shared testing, `orca-flex` for production, each with its own Firestore (Standard, `southamerica-east1`, production mode, deny-all rules). Aliases `dev` and `prod` in `.firebaserc`; dev is the default so a plain deploy never reaches production. Each project gets its own App Hosting backend with **Environment name** `dev` or `prod`, which selects `apphosting.dev.yaml` or `apphosting.prod.yaml` (the project ID for the server).
- Branches (decided 2026-12-14): `dev` is the integration branch; feature branches open pull requests into `dev`, and the `orca-flex-dev` App Hosting backend deploys `dev`. `dev` goes to `main` by pull request; the production backend will deploy `main`.
- `apphosting.yaml`: `minInstances: 0` (nothing billed while idle), `maxInstances: 2` (cost cap), raised when usage requires.

## Consequences

- App Hosting requires the pay-as-you-go **Blaze** plan; usage within the monthly no-cost limits is free. Development stays on Spark with the emulator; when switching to Blaze, set a budget alert.
- Server routes run on Node (the Admin SDK does not support edge runtimes).
- Access control is enforced in server routes (login in step 6, roles in step 7), not in Firestore rules, which stay deny-all.
- Nothing is published before login exists; until then the database holds fictitious data only.
