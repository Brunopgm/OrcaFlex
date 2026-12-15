# API — running and validating locally

Server routes are specified in `docs/features/03b-catalog-api.md`. Locally they use the Firestore emulator, never a real project.

## Requirements

- Node as in `package.json` `engines`, `npm install` done.
- Java 21 or newer (Firestore emulator).

## 1. Automated tests

```
npm run test:emulator
```

Builds the app, starts the emulator, runs `test/emulator/**` and stops it. Every test must pass. It covers:

- `firestore-rules.test.ts`: the browser can neither read nor write.
- `firestore-admin.test.ts`: the server's Admin SDK reaches the emulator.
- `catalog-store.test.ts`: every catalog rule and error at the Firestore level, including two concurrent saves.
- `quotes-store.test.ts`: quote numbers (including ten concurrent creates), totals, every validation error, edits, revisions.
- `quotes-api.test.ts`: every quotes endpoint over HTTP.
- `catalog-api.test.ts`: **every catalog endpoint over HTTP**, end to end: it starts the built server (`.output`) on a free port against the emulator and checks each route's success, every error status and body, and the `404`/`405` fallbacks.

### On GitHub

`.github/workflows/backend-tests.yml` runs the server unit tests and `npm run test:emulator` on every pull request and every push to `main` or `dev` that touches backend files (`server/`, `shared/`, `firebase/`, emulator tests, configs). A newer push cancels the run in progress. Screens, lint and E2E are not part of it (decided 2026-12-14).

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

## 3. Postman (optional, manual)

Two collections: `orcaflex-catalog.postman_collection.json` and `orcaflex-quotes.postman_collection.json` (quotes cannot be deleted, so each run leaves two fictitious quotes; never use real customers).

Import `docs/api/orcaflex-catalog.postman_collection.json`, check the `baseUrl` variable (`http://localhost:3000`) and use **Run collection** with the emulator freshly started. The 18 requests run in order (they pass ids from one to the next) and each has its own checks: creates, edits, every error (`invalid`, `badRequest`, `conflict`, `unitLocked`, `inUse`, `notFound`, `methodNotAllowed`) and deletes, ending with an empty catalog.

Use fictitious data only. Do not point the app at `orca-flex-dev` or `orca-flex` for this: the routes have no login yet.
