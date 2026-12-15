# API — running and validating locally

Server routes are specified in `docs/features/03b-catalog-api.md` and `03d-quotes-api.md`; every route needs a Firebase sign-in (`docs/features/03c-screens-on-api-and-login.md`). Locally they use the Firestore and Auth emulators, never a real project.

## Requirements

- Node as in `package.json` `engines`, `npm install` done.
- Java 21 or newer (Firestore emulator; the Auth emulator runs on Node).

## 1. Automated tests

```
npm run test:emulator
```

Builds the app, starts the Firestore and Auth emulators, runs `test/emulator/**` and stops them. Every test must pass. The HTTP tests sign in with a fictitious Auth emulator user first. It covers:

- `firestore-rules.test.ts`: the browser can neither read nor write.
- `auth-api.test.ts`: every `/api` path answers `401 unauthenticated` without a valid ID token (missing, other scheme, malformed, other project, expired) and works with one.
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
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
NUXT_PUBLIC_FIREBASE_API_KEY=demo-key
NUXT_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-orcaflex.firebaseapp.com
NUXT_PUBLIC_FIREBASE_PROJECT_ID=demo-orcaflex
NUXT_PUBLIC_FIREBASE_APP_ID=demo-app
NUXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
```

Then, in two terminals:

```
npm run emulators   # Firestore on 8080, Auth on 9099, emulator UI on http://127.0.0.1:4000
npm run dev         # app and API on http://localhost:3000
```

Open the app and press "Entrar com Google": the Auth emulator opens its own popup instead of Google, where you add a fictitious account. The emulators start empty and forget everything when stopped. The Firestore tab of the emulator UI shows the `items`, `models`, `quotes` and `counters` documents the API writes; the Authentication tab shows the signed-in users.

## 3. Postman (optional, manual)

Two collections: `orcaflex-catalog.postman_collection.json` and `orcaflex-quotes.postman_collection.json` (quotes cannot be deleted, so each run leaves two fictitious quotes; never use real customers).

Every request needs a sign-in. Get an ID token for a fictitious user from the Auth emulator and put it in the collection variable `idToken` (it lasts one hour):

```bash
curl -s -X POST 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key' -H 'content-type: application/json' -d '{"email":"pessoa.teste@example.com","password":"senha-de-teste","returnSecureToken":true}'
```

Import `docs/api/orcaflex-catalog.postman_collection.json`, check the `baseUrl` variable (`http://localhost:3000`), set `idToken` and use **Run collection** with the emulators freshly started. The 18 requests run in order (they pass ids from one to the next) and each has its own checks: creates, edits, every error (`invalid`, `badRequest`, `conflict`, `unitLocked`, `inUse`, `notFound`, `methodNotAllowed`) and deletes, ending with an empty catalog.

Use fictitious data only. Any Google account can sign in until users and roles exist (step 7, ADR 0005), so `orca-flex-dev` holds fictitious data only and nothing is deployed to `orca-flex`.
