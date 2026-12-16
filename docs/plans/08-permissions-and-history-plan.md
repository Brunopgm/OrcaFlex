# Implementation plan — Step 8: Employee permissions and record history

- Spec: `docs/features/08-permissions-and-history.md` (approved 2026-12-16). Decision: ADR 0008.
- Branch: `feat/stores-and-roles` (continues step 7, on request). PR targets `dev`.
- Validation risk: **high** (authorisation change, new personal data on quotes and history, API contract changes).

## Steps

### 8.1 Shared history model (TDD, pure)

- `shared/history/types.ts`: `HistoryEntity`, `HistoryAction`, `HistoryChange`, `HistoryEntry`, `Actor`.
- `shared/history/diff.ts`: `itemChanges`, `modelChanges`, `quoteChanges` (no customer values).
- `shared/history/format.ts`: pt-BR lines for the panel.
- `shared/history/parse.ts`: parser for untrusted entries (server reply / stored docs).
- Tests: `test/unit/history/*.test.ts`.

### 8.2 Server: actor, permissions, quote creator (TDD)

- `server/access/guards.ts`: `StoreAccess` gains `actor` (email key, name, role) from `event.context.user`.
- Catalog write routes use `withStoreAdmin`.
- `shared/quotes/types.ts`/`parse.ts`: optional `createdBy`. `server/quotes/firestore-quotes.ts`: `saveQuote(db, storeId, actor, …)` sets `createdBy` on create and refuses an employee edit of someone else's (or a legacy) quote with `forbidden`.
- `shared/quotes/results.ts`, `shared/catalog/results.ts`: `forbidden` failure; `app/data/api-client.ts` maps `403 forbidden`; `failure-messages.ts` message.
- Tests: emulator quotes/catalog store and API tests (employee → 403 on catalog writes; employee edits own quote, not another's or a legacy one; admin edits any).

### 8.3 Server: history writes and route (TDD)

- `server/history/firestore-history.ts`: `historyEntry(tx, …)` used by catalog and quote writes; `loadHistory(db, storeId, entity, id)`.
- `server/api/history/index.get.ts` (+ 405 fallback).
- Tests: emulator — each write leaves one entry with the expected changes; failed writes leave none; route isolation between stores; bad query → 400; customer values never present.

### 8.4 UI: roles and Histórico tab

- `app/composables/usePermissions.ts` (`isAdmin`, `canEditQuote`).
- Cadastros hides writes for employees; Orçamentos tab renamed, "Criado por" column, read-only quote view (`QuoteView.vue`).
- Tests: nuxt component tests; E2E employee flow.

### 8.5 UI: Alterações panel

- `app/data/history-repository.ts` + `api-history-repository.ts`, plugin wiring, `app/components/history/HistoryPanel.vue`, buttons in items table, model card and saved quotes.
- Tests: repository unit tests, component test, E2E opening the panel after an edit.

### 8.6 Docs and validation

- `docs/business/spec.md`, `docs/api/` (README + Postman), architecture overview, step 7 spec note.
- Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` (if browsers available locally), `npm run test:emulator` via CI (no local Java).

## Contract, data, security impact

See the spec's "API changes", "Data changes" and "Personal data". Data-access interface changes: `QuoteRepository` result can be `forbidden`; `CatalogRepository` results can be `forbidden`; new `HistoryRepository`.

## Acceptance

Every row of the spec's permission table holds over HTTP (emulator tests); every write leaves exactly one history entry; screens match the spec for both roles; all checks above run and are reported as run.
