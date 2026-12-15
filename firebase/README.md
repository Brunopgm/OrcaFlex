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
| `apphosting.yaml`, `apphosting.dev.yaml`, `apphosting.prod.yaml` (root) | Firebase App Hosting reads them from the app root directory (ADR 0004). The backend's Environment name (`dev` or `prod`) picks the override file with the project ID and the public web config for sign-in. |
| `test/emulator/` | Rules, Admin SDK, sign-in and API tests, run with Vitest inside the emulators (`npm run test:emulator`). |
| `server/utils/firestore.ts` | Server-only Admin app: Firestore (`getDb()`) for the `server/api` routes and Auth (`getAdminAuth()`) for the sign-in check in `server/middleware/auth.ts`. |
| `app/plugins/firebase.client.ts` | Browser side of Firebase: Authentication only (Google sign-in), never Firestore. |

## Branches and environments

| Branch | Deployed to |
|---|---|
| `dev` (integration; feature branches merge here) | App Hosting backend `orcaflex` in `orca-flex-dev` (Environment name `dev`) |
| `main` | Nothing yet: the production App Hosting backend in `orca-flex` comes after users and roles (step 7, ADR 0005). The phase-1 static Hosting deploy was retired. |

## Commands

```
npm run emulators      # Firestore (needs Java 21+) and Auth emulators, project demo-orcaflex
npm run test:emulator  # build, then rules, Admin SDK, sign-in and API tests inside the emulators
npm run deploy:rules        # deploy rules and indexes to dev (orca-flex-dev)
npm run deploy:rules:prod   # deploy rules and indexes to prod (orca-flex)
```

## Sign-in setup (once per real project)

Google sign-in (ADR 0005) needs two settings in the Firebase console of `orca-flex-dev` (and later `orca-flex`):

1. **Authentication → Sign-in method → Google**: enable it.
2. **Authentication → Settings → Authorized domains**: add the App Hosting domain of the backend.

Then copy the web app config (**Project settings → Your apps → Web app**: `apiKey`, `appId`) into `apphosting.dev.yaml`, replacing the `REPLACE_WITH_…` placeholders. These values are public by design; the server checks every sign-in. The emulators need none of this.
