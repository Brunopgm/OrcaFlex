# Implementation plan — Step 3d: Quotes API

- Spec: `docs/features/03d-quotes-api.md` (approved 2026-12-14)
- Branch: `feat/quotes-api` (from `feat/firestore-setup`)
- Validation risk: **medium-high** — server writes of personal data and a shared counter; no screen or data-access interface change.

## Steps

1. **Shared groundwork (no behaviour change):** `server/catalog/http.ts` → `server/http.ts` (`withCatalogDb` → `withDb`, `toResponse` takes any result); `QuoteFailure`/`QuoteResult` → `shared/quotes/results.ts` (re-exported by `app/data/quote-repository.ts`); `cleanInput` from the local quote repository → `cleanQuoteInput` in `shared/quotes/saved.ts`, used by both.
2. **Request parsing (TDD, unit):** `server/quotes/request.ts` (`parseNewQuote`, `parseQuoteUpdate`): exact keys at every level, JSON types, at most 200 lines and 100 items per line. Tests: `test/unit/server/quotes-request.test.ts`.
3. **Store (TDD, emulator):** `server/quotes/firestore-quotes.ts`: `loadQuotes` (validated by `parseQuotes`), `saveQuote` (shared validation first; create = counter + quote in one transaction, up to 25 attempts; edit = read, revision check, recompute). Nothing from quotes is logged. Tests: `test/emulator/quotes-store.test.ts`, including ten concurrent creates.
4. **Routes:** `server/api/quotes/index.get.ts`, `index.post.ts`, `[id].put.ts`, `index.ts` and `[id].ts` (`405`).
5. **HTTP tests:** server start-up moved to `test/emulator/helpers/server.ts` (shared with `catalog-api.test.ts`); `test/emulator/quotes-api.test.ts` covers every route.
6. **Manual kit:** `docs/api/orcaflex-quotes.postman_collection.json`.
7. **Docs and checks:** architecture, API README, roadmap; `npm run lint`, `typecheck`, `test`, `build` here; `test:emulator` in CI (`backend-tests.yml`).

## Impacts

| Area | Impact |
|---|---|
| API contract | New `GET/POST /api/quotes`, `PUT /api/quotes/:id` (spec). |
| Data-access interface | None: result types moved to `shared/` and re-exported unchanged. |
| Data | Firestore `quotes` and `counters/quotes` (emulator and `orca-flex-dev`, fictitious customers only). |
| Security / personal data | Open routes until login; `GET` returns every customer. Not in production before login; no quote data in logs. |
