# 0006 — Host the Nuxt app and its API on Vercel

- Status: accepted
- Date: 2026-12-15
- Supersedes: the hosting part of `0004-firebase-app-hosting.md` (App Hosting, Application Default Credentials). Firestore, deny-all rules, the `orca-flex-dev` / `orca-flex` projects and the emulators stay as decided there.
- Related: `0005-screens-on-api-and-google-login.md`

## Context

With the screens on `server/api` (step 3c) the app needs hosting that runs Nuxt server code. A Vercel project is already connected to the repository and serves `https://orca-flex-sigma.vercel.app/`. Vercel has no Google service identity, so the Firebase Admin SDK cannot use Application Default Credentials there.

## Decision

- Host the Nuxt app (pages and `server/api`) on **Vercel**, built with Nitro's Vercel preset (detected automatically on Vercel). Server routes run as **Node** functions (the Admin SDK does not support edge) in region **`gru1`** (São Paulo), next to Firestore (`southamerica-east1`), set in `nuxt.config.ts` (`nitro.vercel.functions.regions`).
- **Credentials (decided 2026-12-15, option A):** a dedicated service account in the Firebase project, with only the Firestore role it needs (*Cloud Datastore User*), and its JSON key stored **only** as a Vercel environment variable marked **Sensitive**: `NUXT_FIREBASE_SERVICE_ACCOUNT` (the JSON, or the JSON in base64). Never in the repository, `.env.example` values, logs or docs. Without it the server falls back to Application Default Credentials (the emulators locally, or `GOOGLE_APPLICATION_CREDENTIALS` with a key file outside the repo). A key whose project differs from `NUXT_FIREBASE_PROJECT_ID`, or that cannot be read, makes the API answer `500 notConfigured`.
- **Workload Identity Federation (Vercel OIDC) was considered** (no long-lived key) and left for later; it would replace the key without changing app behaviour.
- `https://orca-flex-sigma.vercel.app/` uses **`orca-flex-dev`**. Until users and roles exist (step 7, ADR 0005) it holds fictitious data only; `orca-flex` is not used.
- Firebase Auth "Authorized domains" lists `orca-flex-sigma.vercel.app`. Vercel preview URLs are not listed (Firebase has no wildcard domains), so Google sign-in works only on the main domain and on preview domains added by hand.
- The App Hosting files (`apphosting*.yaml`) are removed; environment variables are set in the Vercel project.

## Consequences

- A long-lived secret exists: rotate the key in the Google Cloud console if it may have leaked, and on any change of who administers the Vercel project. Its permissions are limited to Firestore in `orca-flex-dev`.
- Security headers come from Nuxt `routeRules`, which Nitro's Vercel preset turns into Vercel route headers.
- Serverless cold starts add latency to the first request after idle; acceptable at this scale.
- CI (`backend-tests.yml`) is unchanged: it uses the emulators and no credentials.
