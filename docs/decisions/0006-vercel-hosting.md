# 0006 — Host the Nuxt app and its API on Vercel

- Status: accepted
- Date: 2026-12-15
- Supersedes: the hosting part of `0004-firebase-app-hosting.md` (App Hosting, Application Default Credentials). Firestore, deny-all rules, the `orca-flex-dev` / `orca-flex` projects and the emulators stay as decided there.
- Related: `0005-screens-on-api-and-google-login.md`

## Context

With the screens on `server/api` (step 3c) the app needs hosting that runs Nuxt server code. A Vercel project is already connected to the repository and serves `https://orca-flex-sigma.vercel.app/`. Vercel has no Google service identity, so the Firebase Admin SDK cannot use Application Default Credentials there.

## Decision

- Host the Nuxt app (pages and `server/api`) on **Vercel**, built with Nitro's Vercel preset (detected automatically on Vercel). Server routes run as **Node** functions (the Admin SDK does not support edge) in region **`gru1`** (São Paulo), next to Firestore (`southamerica-east1`), set in `nuxt.config.ts` (`nitro.vercel.functions.regions`).
- **Credentials: Workload Identity Federation (decided 2026-12-15).** No service-account key exists: the organisation policy `iam.disableServiceAccountKeyCreation` forbids them, and that is the safer choice anyway. Vercel's OIDC Federation (team issuer) gives each request a short-lived token naming the Vercel team, project and environment (`x-vercel-oidc-token`). A Google Cloud Workload Identity pool and provider trust that issuer only for this Vercel project, and allow it to act as a dedicated service account with *Cloud Datastore User* and *Firebase Authentication Viewer*. The latter grants the `firebaseauth.users.get` permission used by the Admin SDK's revoked/disabled-token check. The server exchanges the token with Google's STS and impersonates that account (`google-auth-library` `IdentityPoolClient`).
- The Admin SDK's Firestore client uses `@google-cloud/firestore` (the library the Admin SDK wraps; same types and `FieldValue`) with the federated Google Auth client. The Firebase Admin app receives an adapter over that same client so Auth can look up user records for `verifyIdToken(token, true)`; signature verification alone uses public certificates, while the revocation and disabled-account check requires this authenticated lookup.
- Configuration, none of it secret: `NUXT_FIREBASE_FEDERATION_PROJECT_NUMBER`, `_POOL_ID`, `_PROVIDER_ID`, `_SERVICE_ACCOUNT` (`server/utils/federation.ts`). All empty, or not running on Vercel (`VERCEL` unset; the settings are then ignored with one warning): Application Default Credentials (emulators, or `gcloud auth application-default login` with your own Google account locally). Partly set or malformed: `500 notConfigured`.
- A service-account key in a Sensitive Vercel variable was considered first and dropped: key creation is blocked, and a leaked key would work until revoked.
- `https://orca-flex-sigma.vercel.app/` uses **`orca-flex-dev`**. Until users and roles exist (step 7, ADR 0005) it holds fictitious data only; `orca-flex` is not used.
- Firebase Auth "Authorized domains" lists `orca-flex-sigma.vercel.app`. Vercel preview URLs are not listed (Firebase has no wildcard domains), so Google sign-in works only on the main domain and on preview domains added by hand.
- The App Hosting files (`apphosting*.yaml`) are removed; environment variables are set in the Vercel project.

## Consequences

- No long-lived Google secret exists. Whoever can deploy to this Vercel project can reach Firestore and read Firebase Authentication user records in `orca-flex-dev` through the service account; the provider's condition limits that to this Vercel project. Tokens last minutes, and nothing in Vercel needs rotating.
- The Vercel token is sent to Google only when the server needs a new access token (about hourly), and federated Firestore access works only on Vercel deployments (local work uses the emulators). The exchange cannot be tested outside Vercel; the first deploy is the check (`firebase/README.md`).
- Security headers come from Nuxt `routeRules`, which Nitro's Vercel preset turns into Vercel route headers.
- Serverless cold starts add latency to the first request after idle; acceptable at this scale.
- CI (`backend-tests.yml`) is unchanged: it uses the emulators and no credentials.
