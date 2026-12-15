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

**Google Cloud console (same project) → IAM & Admin**

4. **Service accounts → Create**: e.g. `orcaflex-server`, with only the role **Cloud Datastore User** (Firestore read/write). Checking sign-in tokens needs no role.
5. On that account, **Keys → Add key → JSON**. The file is a secret: paste it into Vercel (next step), then delete the downloaded file. Never commit it, send it in chat or put it in `.env.example`.

**Vercel → Project → Settings → Environment Variables** (Production and Preview)

| Variable | Value |
|---|---|
| `NUXT_FIREBASE_PROJECT_ID` | `orca-flex-dev` |
| `NUXT_FIREBASE_SERVICE_ACCOUNT` | the whole JSON key (or it in base64); **mark Sensitive** |
| `NUXT_PUBLIC_FIREBASE_API_KEY`, `NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NUXT_PUBLIC_FIREBASE_PROJECT_ID`, `NUXT_PUBLIC_FIREBASE_APP_ID` | the web app config from step 3 |

Redeploy after changing variables (the public ones are read at build time). A missing, unreadable or other-project key makes the API answer `500 notConfigured` (logged on the server without the key). Rotate the key (create a new one, update Vercel, delete the old one) if it may have leaked or when who administers the Vercel project changes.
