# API — running and validating locally

Server routes are specified in `docs/features/03b-catalog-api.md`. Locally they use the Firestore emulator, never a real project.

## Requirements

- Node as in `package.json` `engines`, `npm install` done.
- Java 21 or newer (Firestore emulator).

## 1. Automated tests

```
npm run test:emulator
```

Starts the emulator, runs `test/emulator/**` (rules, Admin SDK, catalog store) and stops it. Every test must pass.

## 2. Run the app against the emulator

Create `.env` in the project root (git-ignored):

```
NUXT_FIREBASE_PROJECT_ID=demo-orcaflex
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
```

Then, in two terminals:

```
npm run emulators   # Firestore on 8080, emulator UI on http://127.0.0.1:4000
npm run dev         # app and API on http://localhost:3000
```

The emulator starts empty and forgets everything when stopped. The Firestore tab of the emulator UI shows the `items` and `models` documents the API writes.

## 3. Postman

Import `docs/api/orcaflex-catalog.postman_collection.json`, check the `baseUrl` variable (`http://localhost:3000`) and use **Run collection** with the emulator freshly started. The 18 requests run in order (they pass ids from one to the next) and each has its own checks: creates, edits, every error (`invalid`, `badRequest`, `conflict`, `unitLocked`, `inUse`, `notFound`, `methodNotAllowed`) and deletes, ending with an empty catalog.

Use fictitious data only. Do not point the app at `orca-flex-dev` or `orca-flex` for this: the routes have no login yet.
