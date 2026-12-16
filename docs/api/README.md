# API — running and validating locally

Server routes are specified in `docs/features/03b-catalog-api.md`, `03d-quotes-api.md` and, for stores, members and requests, `07-stores-and-roles.md`; every route needs a Firebase sign-in with a verified Google account (`docs/features/03c-screens-on-api-and-login.md`, ADR 0007), and catalog and quotes routes reach only the caller's own store. Locally they use the Firestore and Auth emulators, never a real project.

## Requirements

- Node as in `package.json` `engines`, `npm install` done.
- Java 21 or newer (Firestore emulator; the Auth emulator runs on Node).

## 1. Automated tests

```
npm run test:emulator
```

Builds the app, starts the Firestore and Auth emulators, runs `test/emulator/**` and stops them. Every test must pass. The HTTP tests sign in fictitious people **with Google** on the Auth emulator (`accounts:signInWithIdp`) and seed the stores and members they need. It covers:

- `firestore-rules.test.ts`: the browser can neither read nor write.
- `auth-api.test.ts`: every `/api` path answers `401 unauthenticated` without a valid ID token (missing, other scheme, malformed, other project, expired, not Google, unverified email); a valid one without a store gets `403 noStore` on store data.
- `access-resolve.test.ts`: how a signed-in email becomes platform admin, store member (with role and store status) or nobody.
- `isolation.test.ts`: **no catalog or quotes route lets one store see or change another store's data**; quote numbers per store; `403 noStore` without an active store; removals and suspensions apply on the next request.
- `account-api.test.ts`, `stores-admin-api.test.ts`, `team-api.test.ts`: `/api/me`, store requests, the platform admin's routes and the team routes, with every rule (last admin, neutral `unavailable`, revisions, who may call).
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
NUXT_PLATFORM_ADMIN_EMAIL=plataforma.teste@example.com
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

Open the app and press "Entrar com Google": the Auth emulator opens its own popup instead of Google, where you add a fictitious account. A new account lands on "Cadastrar minha loja"; sign in (in another browser profile) as `plataforma.teste@example.com` to approve it in "Lojas". The emulators start empty and forget everything when stopped. The Firestore tab of the emulator UI shows `stores` (each with its `items`, `models`, `quotes` and `counters`), `members`, `storeRequests` and `storeNames`; the Authentication tab shows the signed-in users.

## 3. Postman (optional, manual)

Three collections: `orcaflex-catalog.postman_collection.json`, `orcaflex-quotes.postman_collection.json` (quotes cannot be deleted, so each run leaves two fictitious quotes; never use real customers; it also reads the created quote's history from `/api/history`) and `orcaflex-access.postman_collection.json` (`/api/me`, store requests, Lojas, Equipe).

Every request needs a **Google** sign-in (ADR 0007), and catalog and quotes requests need a store. Get an ID token for a fictitious Google user from the Auth emulator and put it in the collection variable `idToken` (it lasts one hour):

```bash
curl -s -X POST 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo-key' -H 'content-type: application/json' -d '{"postBody":"id_token={\"sub\":\"pessoa-teste\",\"email\":\"pessoa.teste@example.com\",\"email_verified\":true}&providerId=google.com","requestUri":"http://127.0.0.1","returnSecureToken":true}'
```

For the catalog and quotes collections, make that person a store **admin** first (since step 8, ADR 0008, employees get `403 forbidden` on catalog writes and on quotes they did not create): in the app, request a store as them and approve it as the platform admin (or run the access collection, whose platform-admin token is a second variable, `platformToken`).

Import `docs/api/orcaflex-catalog.postman_collection.json`, check the `baseUrl` variable (`http://localhost:3000`), set `idToken` and use **Run collection** with the emulators freshly started. The 18 requests run in order (they pass ids from one to the next) and each has its own checks: creates, edits, every error (`invalid`, `badRequest`, `conflict`, `unitLocked`, `inUse`, `notFound`, `methodNotAllowed`) and deletes, ending with an empty catalog.

Use fictitious data only. Since step 7 (ADR 0007) only approved stores and their members reach store data; `orca-flex-dev` still holds fictitious data only, and production waits for the remaining step 3c follow-ups (`docs/plans/03c-review-follow-ups.md`).
