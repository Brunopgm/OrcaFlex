# Implementation plan — Step 3b: Catalog API

- Spec: `docs/features/03b-catalog-api.md` (approved 2026-12-14)
- Branch: `feat/catalog-api` (from `feat/firestore-setup`)
- Validation risk: **medium** — new server routes and data writes; no screen or data-access interface change.

## Steps

### 1. Request parsing (TDD, unit)

`server/catalog/request.ts`: `parseItemBody`, `parseModelBody` (with or without `revision`), `parseRevision` (query string), `parseRecordId` (route parameter). Strict: only the expected keys, expected JSON types, revision integer ≥ 1, id `[A-Za-z0-9_-]{1,128}`, raw body ≤ 64 KB. Anything else → `badRequest`. Business checks (name, price range, quantities) are left to the shared validation, which answers `invalid`.

Tests: `test/unit/server/catalog-request.test.ts`.

### 2. HTTP mapping (TDD, unit)

`server/catalog/http.ts`: `toResponse(result, successStatus)` → `{ status, body }` with the status table from the spec; `readJsonBody(event)` (raw body, size limit, `JSON.parse`), `withCatalogDb(event, run)` (gets `getDb()`, maps `FirestoreConfigError` → `500 notConfigured` and unexpected errors → `500 saveFailed`, logged without the body).

Tests: `test/unit/server/catalog-http.test.ts`.

### 3. Firestore store (TDD, emulator)

`server/catalog/firestore-catalog.ts`: `loadCatalog(db)`, `saveItem(db, input, target?)`, `deleteItem(db, target)`, `saveModel(db, input, target?)`, `deleteModel(db, target)`, returning `CatalogResult` from `app/data/catalog-repository.ts`. Each write is one `runTransaction` that reads both collections, validates with `parseCatalog`, applies `itemErrors` / `modelErrors` / `modelsUsingItem` and the revision check, then writes. A corrupted document → `CorruptCatalogError` → `saveFailed`.

Tests: `test/emulator/catalog-store.test.ts` (every case in the spec, including two concurrent saves).

### 4. Routes (plus JSON `404`/`405` fallbacks, see spec)

`server/api/catalog/index.get.ts`, `items/index.post.ts`, `items/[id].put.ts`, `items/[id].delete.ts`, `models/index.post.ts`, `models/[id].put.ts`, `models/[id].delete.ts`. Each: parse → store → `toResponse`.

### 5. HTTP tests and manual validation kit

- `test/emulator/catalog-api.test.ts`: every route over HTTP against the built server and the emulator. Emulator test files run one at a time (`fileParallelism: false`); `test:emulator` runs `nuxt build` first.
- `apphosting.dev.yaml` / `apphosting.prod.yaml`: `NUXT_FIREBASE_PROJECT_ID` per App Hosting environment (used when publishing).

- `docs/api/orcaflex-catalog.postman_collection.json`: one request per route and the main errors, with `baseUrl` and ids captured between requests.
- `docs/api/README.md`: run the emulator and `npm run dev` with `.env` (`NUXT_FIREBASE_PROJECT_ID=demo-orcaflex`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`), then the collection.

### 5b. Continuous integration

`.github/workflows/backend-tests.yml`: server unit tests and `npm run test:emulator` (Node 24, Java 21, cached emulator) on pull requests and pushes to `main` that touch backend files. Backend only, by decision.

### 6. Documentation and checks

Update `docs/architecture/overview.md` (API layer and routes), `docs/features/03-firestore.md` (no `nameKey`), roadmap line in `docs/business/spec.md`. Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`; `npm run test:emulator` and `npm run test:e2e` by the reviewer (the authoring session cannot run the emulator or the browsers).

## Impacts

| Area | Impact |
|---|---|
| API contract | New `server/api/catalog` routes (spec). New server-only reasons `badRequest`, `notConfigured`. |
| Data-access interface | None (screens still on `localStorage`). |
| Data | Firestore collections `items` and `models` (emulator and `orca-flex-dev` only). |
| Security | Open routes until login; not deployed to production before step 6. Strict input parsing; no bodies in logs. |
