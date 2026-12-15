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
| `firebase.json` (root) | The Firebase CLI looks for it in the project root. Holds phase 1 static Hosting (ADR 0003), the Firestore rules and indexes paths and the emulator ports (Firestore 8080, UI 4000). |
| `.firebaserc` (root) | Read next to `firebase.json`. Aliases `dev` = `orca-flex-dev` (default) and `prod` = `orca-flex`. The emulator always runs with `--project demo-orcaflex`, which never reaches real Firebase services. |
| `apphosting.yaml`, `apphosting.dev.yaml`, `apphosting.prod.yaml` (root) | Firebase App Hosting reads them from the app root directory (ADR 0004). The backend's Environment name (`dev` or `prod`) picks the override file with the project ID. |
| `.github/workflows/firebase-hosting-*.yml` | GitHub Actions only reads workflows from that folder (ADR 0003). |
| `test/emulator/` | Rules and Admin SDK tests, run with Vitest inside the emulator (`npm run test:emulator`). |
| `server/utils/firestore.ts` | Server-only Firestore access (`getDb()`), used by the `server/api` routes. |

## Branches and environments

| Branch | Deployed to |
|---|---|
| `dev` (integration; feature branches merge here) | App Hosting backend `orcaflex` in `orca-flex-dev` (Environment name `dev`) |
| `main` | Static Hosting (phase 1, ADR 0003); later the production App Hosting backend in `orca-flex` |

## Commands

```
npm run emulators      # Firestore emulator (needs Java 21+), project demo-orcaflex
npm run test:emulator  # build, then rules, Admin SDK and catalog API tests inside the emulator
npm run deploy:rules        # deploy rules and indexes to dev (orca-flex-dev)
npm run deploy:rules:prod   # deploy rules and indexes to prod (orca-flex)
```
