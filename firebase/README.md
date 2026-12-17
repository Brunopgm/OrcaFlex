# Firebase files

Firebase configuration that the Firebase CLI lets us keep out of the project root lives in this folder. Files that the tools require in a fixed place stay where they are and are listed here so everything can be found from one page.

## In this folder

| File | Purpose |
|---|---|
| `firestore.rules` | Firestore security rules. Deny all client reads and writes; only Nuxt server routes reach Firestore through the Admin SDK (ADR 0004). |
| `firestore.indexes.json` | Composite indexes, versioned (none yet). |

New Firebase files that the CLI can point to (for example Storage rules) go here too, referenced from `firebase.json`.

## Kept elsewhere (fixed location)

| File | Why it stays there |
|---|---|
| `firebase.json` (root) | The Firebase CLI looks for it in the project root. Holds the Firestore rules and indexes paths and the emulator ports (Firestore 8080, Auth 9099, UI 4000). |
| `.firebaserc` (root) | Read next to `firebase.json`. Aliases `dev` = `orca-flex-dev` (default) and `prod` = `orca-flex`. The emulator always runs with `--project demo-orcaflex`, which never reaches real Firebase services. |
| `test/emulator/` | Rules, Admin SDK, sign-in and API tests, run with Vitest inside the emulators (`npm run test:emulator`). |
| `server/utils/firestore.ts` | Server-only Admin app: Firestore (`getDb()`) for the `server/api` routes and Auth (`getAdminAuth()`) for the sign-in check in `server/middleware/auth.ts`. |
| `app/plugins/firebase.client.ts` | Browser side of Firebase: Authentication only (Google sign-in), never Firestore. |

## Branches and environments

| Branch | Deployed to |
|---|---|
| The Vercel project's production branch (Vercel → Settings → Git) | `https://orca-flex-sigma.vercel.app/`, using `orca-flex-dev` (ADR 0006) |
| Other branches | Vercel preview deployments, same variables; Google sign-in only on domains added to Authorized domains |

The app and its API run on Vercel (ADR 0006); App Hosting and the phase-1 static Hosting deploy were retired. The production project `orca-flex` is not used until users and roles exist (step 7, ADR 0005).

## Commands

```
npm run emulators      # Firestore (needs Java 21+) and Auth emulators, project demo-orcaflex
npm run test:emulator  # build, then rules, Admin SDK, sign-in and API tests inside the emulators
npm run deploy:rules        # deploy rules and indexes to dev (orca-flex-dev)
npm run deploy:rules:prod   # deploy rules and indexes to prod (orca-flex)
```

## Vercel and sign-in setup (once per real project)

For `orca-flex-dev` (and later `orca-flex`); the emulators need none of this.

**Firebase console**

1. **Authentication → Sign-in method → Google**: enable it.
2. **Authentication → Settings → Authorized domains**: add `orca-flex-sigma.vercel.app` (and any preview domain that should allow sign-in; there are no wildcards).
3. **Project settings → Your apps → Web app**: note `apiKey`, `authDomain`, `projectId`, `appId` (public by design; the server checks every sign-in).

**Vercel → Project → Settings → Security → OIDC Federation**

4. Turn it on with **Issuer mode: Team**. Note the team slug (in the Vercel URL) and the project name. The issuer is then `https://oidc.vercel.com/<team-slug>` and the audience `https://vercel.com/<team-slug>`.

**Google Cloud console (same project)** — no key is created (the organisation forbids them)

5. **APIs & Services**: enable *IAM Service Account Credentials API* and *Security Token Service API*.
6. **IAM & Admin → Service accounts → Create**: e.g. `orcaflex-server`, then in **IAM** grant it only **Cloud Datastore User** (`roles/datastore.user`) and **Firebase Authentication Viewer** (`roles/firebaseauth.viewer`) on the project. The latter grants `firebaseauth.users.get`, needed because every API request checks token revocation and disabled accounts by reading the corresponding Auth user.
7. **IAM & Admin → Workload Identity Federation → Create pool**: pool id e.g. `vercel`; provider **OpenID Connect**, provider id e.g. `vercel-oidc`:
   - Issuer: `https://oidc.vercel.com/<team-slug>`; allowed audience: `https://vercel.com/<team-slug>`.
   - Attribute mapping: `google.subject = assertion.sub`, `attribute.project = assertion.project`, `attribute.environment = assertion.environment`.
   - Attribute condition: `assertion.project == "<vercel-project-name>"` (only this Vercel project; add `&& assertion.environment == "production"` to exclude previews).
8. On the service account → **Principals with access → Grant access**: principal `principalSet://iam.googleapis.com/projects/<project-number>/locations/global/workloadIdentityPools/vercel/attribute.project/<vercel-project-name>`, role **Workload Identity User**.

**Vercel → Project → Settings → Environment Variables** (Production and Preview; none is secret)

| Variable | Value |
|---|---|
| `NUXT_FIREBASE_PROJECT_ID` | `orca-flex-dev` |
| `NUXT_PLATFORM_ADMIN_EMAIL` | `orcflex0@gmail.com`: the platform admin, who approves stores (ADR 0007). Required: without it every `/api` request answers `500 notConfigured` |
| `NUXT_FIREBASE_FEDERATION_PROJECT_NUMBER` | the project **number** (Google Cloud console home), not its id |
| `NUXT_FIREBASE_FEDERATION_POOL_ID` | `vercel` (step 7) |
| `NUXT_FIREBASE_FEDERATION_PROVIDER_ID` | `vercel-oidc` (step 7) |
| `NUXT_FIREBASE_FEDERATION_SERVICE_ACCOUNT` | `orcaflex-server@orca-flex-dev.iam.gserviceaccount.com` (step 6) |
| `NUXT_PUBLIC_FIREBASE_API_KEY`, `NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NUXT_PUBLIC_FIREBASE_PROJECT_ID`, `NUXT_PUBLIC_FIREBASE_APP_ID` | the web app config from step 3 |

**Running locally against `orca-flex-dev`** (instead of the emulators): set `NUXT_FIREBASE_PROJECT_ID` and the `NUXT_PUBLIC_FIREBASE_*` values in `.env`, run `gcloud auth application-default login` once, set `GOOGLE_CLOUD_QUOTA_PROJECT` to the same project id (the revocation check calls the Identity Toolkit API, which refuses user credentials without a quota project: every sign-in then fails and the app shows "Não foi possível verificar seu acesso"), and leave the `NUXT_FIREBASE_FEDERATION_*` variables empty (outside Vercel they are ignored with a warning). Your own Google account then reaches Firestore, with its own permissions; no key is involved. Remember the data there is shared: fictitious only.

**Moving to stores (step 7, once per real project).** Catalog and quotes now live under `stores/{storeId}/`. The old root collections `items`, `models`, `quotes` and `counters` (fictitious data, decided 2026-12-16) are no longer read and must be deleted by hand, e.g. `firebase firestore:delete --project dev --recursive items` (and the same for `models`, `quotes`, `counters`). This is destructive: check the project first. Then sign in as the platform admin and approve the first store.

Redeploy after changing variables (the public ones are read at build time). Missing or malformed federation settings make the API answer `500 notConfigured` (logged on the server). If federation works but Auth checks fail, verify the service account has `roles/firebaseauth.viewer` on the Firebase project (permission `firebaseauth.users.get`) and that Identity Toolkit API access is enabled. If Google refuses the federation exchange, saving and loading fail with a server error ("O servidor encontrou um erro…") and the Vercel function log shows Google's reason: check the issuer, audience, attribute condition and Workload Identity User grant. These checks require a Vercel deployment.
