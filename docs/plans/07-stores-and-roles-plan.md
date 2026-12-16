# Implementation plan — Step 7: Stores, sign-up and roles

- Spec: `docs/features/07-stores-and-roles.md` (approved 2026-12-16). Decision: `docs/decisions/0007-stores-and-roles.md` (accepted).
- Branch: `feat/stores-and-roles` (from `dev` at `00f3822`). PR targets `dev`.
- Validation risk: **high**. Authorisation and multi-tenant isolation, new personal data (member emails and names), changes to every data-access interface and API route, and a destructive one-off on the dev database.

## Assumptions and exclusions

- Exclusions as in the spec's "Out of scope". The step 3c follow-ups are **not** in this step, except the two the spec names: Google-only tokens with revocation check (step 3), and erasing the draft whenever the session or access ends (step 10).
- All automated tests use the emulators (`demo-orcaflex`) and fictitious people (`*@example.com`). Nothing touches `orca-flex-dev` or `orca-flex` until the manual step at the end, which needs your approval.
- Each step that adds behaviour starts with a failing test (TDD). Each step ends with `npm run lint`, `npm run typecheck`, `npm test`. Server steps also run `npm run test:emulator`, and UI steps run `npm run test:e2e` where their specs exist. One commit per step; nothing is pushed without approval.

## Steps

### 1. Configuration and ADR (no behaviour change)

- `nuxt.config.ts`: `runtimeConfig.platformAdminEmail: ''` (server only; `NUXT_PLATFORM_ADMIN_EMAIL`). `.env.example`: the name, no value. Emulator server helper and Playwright web server set a fictitious value (`plataforma.teste@example.com`).
- ADR 0007 committed as proposed; status changes to accepted on plan approval.
- Checks: lint, typecheck, build.
- Acceptance: builds. The new setting is not exposed in `runtimeConfig.public`.

### 2. Shared access rules (TDD, pure)

- `shared/access/` (new):
  - `types.ts`: `Role`, `StoreStatus`, `Member`, `Store`, `StoreRequest`, `Access` (`platformAdmin` | `member` | `none`), `Me`.
  - `email.ts`: `emailKey()` (trim, lower case; rejects non-emails, at most 254 characters). Reuses the email check in `shared/quotes/phone.ts`, or moves it here.
  - `validation.ts`: store name (required, 80 characters max, key via the existing name normalisation in `shared/catalog/names.ts`), member input (email + role).
  - `rules.ts`: `canChangeMember` (last-admin rule), `isLastAdmin`.
  - `results.ts`: result and failure types for account, team and stores-admin (`invalid`, `conflict`, `notFound`, `lastAdmin`, `unavailable` (email cannot be added; neutral), `noStore`, `forbidden`, `saveFailed`, `unauthenticated`).
  - `parse.ts`: parsers for untrusted replies and stored documents (`Me`, members, stores, requests).
- Tests: `test/unit/access/*.test.ts`.
- Acceptance: every rule in the spec's "Further rules" that does not need Firestore has a unit test.

### 3. Google-only, verified, non-revoked tokens (TDD)

- `server/auth/verify.ts`: the verifier returns `sign_in_provider` and `email_verified`. `authenticate` refuses others and requires an email. `AuthUser` gains `name?` (from the token).
- `server/middleware/auth.ts`: `verifyIdToken(token, true)`.
- `test/emulator/helpers/server.ts`: `signIn(email, name)` switches to `accounts:signInWithIdp` with `providerId=google.com` (an emulator-only fake Google token), so tests sign in as Google users. A new `signInWithPassword()` is kept for the refusal test.
- Tests: `test/unit/server/auth.test.ts` (other provider, unverified email, missing email → refused). `test/emulator/auth-api.test.ts` (password sign-in → 401; Google sign-in → passes the check).
- Acceptance: only verified Google sign-ins reach a route.

### 4. Access resolution and HTTP errors (TDD)

- `server/access/resolve.ts`: `resolveAccess(db, user, platformAdminEmail)` reads `members/{emailKey}` and `stores/{storeId}` and returns `Access`. On a member's first sign-in it fills in their `name`, and their `uid` if missing. That write is best-effort: a failed write is ignored, never logged with personal data.
- `server/middleware/auth.ts`: after authentication, sets `event.context.access`. Missing `platformAdminEmail` → `500 notConfigured`.
- `server/access/guards.ts`: `requireStore(event)` → `{ storeId, role }` or `403 noStore`; `requireStoreAdmin(event)` → `403 forbidden` for employees; `requirePlatformAdmin(event)` → `403 forbidden`.
- `server/http.ts`: `noStore` and `forbidden` → 403; `lastAdmin` and `unavailable` → 409.
- Tests: unit tests for the guards and HTTP mapping. Emulator tests for `resolveAccess` (member, suspended store → `noStore`, platform admin by config, unknown email, email in different case).
- Acceptance: every request carries a resolved access before any route runs.

### 5. Catalog and quotes scoped to the store (TDD; API behaviour change)

- `server/catalog/firestore-catalog.ts` and `server/quotes/firestore-quotes.ts`: every function takes a `storeId` and builds `stores/{storeId}/items|models|quotes|counters`. Root collection constants are removed.
- Every route under `server/api/catalog` and `server/api/quotes` calls `requireStore(event)` first and passes only that `storeId`.
- `test/e2e/helpers/backend.ts` and the emulator tests seed under a store.
- Tests: existing store and API emulator tests move under a store. New `test/emulator/isolation.test.ts`: two stores, each with a member. For every catalog and quote route (list, create, update and delete by id), store B's member cannot see or change store A's records (`404` by id, absent from lists), and each store's quote numbers start at 1. Someone with no store → `403 noStore` on every route. A member of a suspended store → `403 noStore`.
- Acceptance: no catalog or quote path is built without a `storeId` from access. Isolation tests pass.

### 6. Account API: who am I, store requests (TDD)

- `server/access/firestore-account.ts`; routes `GET /api/me`, `POST /api/store-requests`, `DELETE /api/store-requests/mine`.
- Rules: a request only from someone with no membership and not the platform admin. At most one pending request; a rejected request is replaced by a new one. The name is validated (uniqueness is checked again at approval).
- Tests: emulator API tests per spec rule (`409` when already a member or already pending, `400 invalid`, cancel).
- Acceptance: `/api/me` answers for every situation in the spec's routing table.

### 7. Platform admin API (TDD)

- `server/access/firestore-stores-admin.ts`; routes `GET /api/admin/stores`, `POST /api/admin/store-requests/:uid/approve` and `/reject`, `PUT /api/admin/stores/:id` (`{ status, revision }`), `POST /api/admin/stores/:id/admins` (`{ email }`).
- Approval is one transaction: the request is still pending, `storeNames/{nameKey}` is free and the requester has no membership. It creates the store, the name reservation and the admin member, then deletes the request.
- Adding an admin: the email is not in another store, has no pending request and is not the platform admin; otherwise `409 unavailable`.
- Tests: every route refuses non-admins (`403`); duplicate name, double approval, stale revision, recovery admin; the reply never contains quotes or catalog data.
- Acceptance: platform admin flows work end to end over HTTP.

### 8. Team API (TDD)

- `server/access/firestore-team.ts`; routes `GET /api/team`, `POST /api/team`, `PUT /api/team/:emailKey` (`{ role, revision }`), `DELETE /api/team/:emailKey?revision=`.
- Rules: store admin only. Only members of the admin's own store can be changed (a member of another store → `404`, revealing nothing). Last-admin rule. The neutral `unavailable` for emails in use elsewhere.
- Tests: employee → `403`; cross-store target → `404`; last admin cannot be demoted or removed (including themself); a removed member gets `403 noStore` on their next request; a role change applies on the next request.
- Acceptance: the team rules in the spec hold over HTTP.

### 9. Client data layer (interface change, reported)

- `app/data/api-client.ts`: `failureFrom` maps `403 noStore` and `forbidden`, and `409 lastAdmin` and `unavailable`. `loadFailure` gains `noStore`.
- `app/data/catalog-repository.ts` `LoadStatus` and the quote repository statuses gain `noStore`. `CatalogFailure` and the quote failures gain `noStore`.
- New repositories: `account-repository.ts` (`me()`, `requestStore(name)`, `cancelRequest()`), `team-repository.ts`, `stores-admin-repository.ts`, plus HTTP implementations, provided by `app/plugins/data.client.ts`.
- `app/data/failure-messages.ts`: pt-BR messages for the new reasons.
- Tests: `test/unit/data/api-repositories.test.ts` and new repository tests (statuses, parsers refuse bad replies).
- Acceptance: screens can tell "no access" from "server error".

### 10. Routing by access, status screens, draft erase (TDD)

- `app/composables/useAccount.ts`: `me` state, loaded after sign-in and reloaded on tab focus and on any `noStore` result.
- `app/middleware/auth.global.ts`: after sign-in, routes by `me` (platform admin → `/lojas`; member → store pages, and `/equipe` for admins only; no store → `/cadastro-loja`; pending, rejected or suspended → `/acesso`). `safeReturnPath` is used only within the allowed set.
- Pages: `app/pages/cadastro-loja.vue` (name + "Enviar solicitação"), `app/pages/acesso.vue` (pending with "Cancelar solicitação", rejected with "Enviar nova solicitação", suspended; a removed person lands on `/cadastro-loja` instead of a "Sem acesso" screen, as amended in the spec's rule 8). Both use the `auth` layout with Sair.
- `AppNavigation.vue`: store name (text). Equipe link for admins. The platform admin sees only "Lojas".
- Draft: erased when access is lost (`noStore`) and when a sign-out happens in another tab or the session expires (`app/plugins/firebase.client.ts`, step 3c follow-up 3).
- Tests: component tests for the new pages and the navigation per role. Guard unit tests per situation.
- Acceptance: every row of the spec's routing table lands on the right screen.

### 11. Lojas and Equipe screens (TDD)

- `app/pages/lojas.vue` + `app/components/stores/*` (pending requests with Aprovar/Recusar and confirmation; stores table with Suspender/Reativar and "Adicionar administrador").
- `app/pages/equipe.vue` + `app/components/team/*` (table, "Adicionar pessoa" dialog, role change, remove with confirmation, last-admin message).
- Responsive as in spec §5 (tables scroll inside their box; touch targets ≥ 44 px). New icons added to `icon.clientBundle` if a scan misses them. User text is shown as text only.
- Tests: component tests (empty, list, dialogs, failure messages).
- Acceptance: the screens match the spec on phone, tablet and desktop.

### 12. End-to-end (Playwright, phone/tablet/desktop)

- `test/e2e/helpers`: global setup signs in four fictitious Google people through the emulator popup (platform admin, store admin, employee, outsider) and keeps one storage state each. `test.use({ as: 'storeAdmin' | 'employee' | 'platformAdmin' | 'outsider' | 'signedOut' })` replaces `signedIn`. Before each test the backend fixture creates "Loja Teste" with the admin and employee and seeds its catalog.
- Existing specs run as the store admin (default) without other changes.
- New `test/e2e/stores.spec.ts`: outsider requests a store → platform admin approves → the new admin adds an employee → the employee sees the store's quotes and catalog but not Equipe. A second store sees none of Loja Teste's quotes. A suspended store shows "Loja suspensa". Responsive checks on every new screen.
- Acceptance: `npm run test:e2e` green.

### 13. Documentation

- `docs/business/spec.md` (§5 navigation and screens, §6 constraints, §8 roadmap step 7, §10), `docs/architecture/overview.md` (access layer, new contracts, Firestore paths, personal data), `docs/api/README.md` + a new Postman collection for account/team/admin, `firebase/README.md` (manual setup: `NUXT_PLATFORM_ADMIN_EMAIL`, deleting root collections), `docs/plans/03c-review-follow-ups.md` (mark items done here). ADR 0007 → accepted.

### 14. Validation (TJ validation skill)

- Full checks: `npm run lint`, `typecheck`, `test`, `build`, `test:emulator`, `test:e2e`. Independent review with a security focus on isolation and privilege escalation: an employee becoming admin, a store member reaching `/api/admin`, member enumeration through `unavailable` or `404`.

### Manual, after merge (your approval needed)

- On `orca-flex-dev`: set `NUXT_PLATFORM_ADMIN_EMAIL=orcflex0@gmail.com` on Vercel, and delete the root collections `items`, `models`, `quotes`, `counters` (fictitious data, per decision). Destructive: I will name the exact commands and wait for your yes.

## Contract, data and security impact

- **API:** new routes in spec "API changes". `/api/catalog/**` and `/api/quotes/**` keep their paths and payloads but are scoped to the caller's store and can answer `403 noStore`. Every `/api` route now refuses tokens that are not from Google, are unverified or are revoked (`401`).
- **Data-access interfaces:** `LoadStatus` and the failures of `CatalogRepository` and `QuoteRepository` gain `noStore`. New `AccountRepository`, `TeamRepository`, `StoresAdminRepository`.
- **Firestore:** new `stores`, `stores/*/…`, `members`, `storeRequests`, `storeNames`. Root `items`, `models`, `quotes`, `counters` are retired. No new indexes expected (single-document reads and whole-subcollection lists). Rules stay deny-all.
- **localStorage:** no shape change. `orcaflex.draft` is now also erased when access is lost or the session ends.
- **Configuration:** `NUXT_PLATFORM_ADMIN_EMAIL` (server only, required; missing → `500 notConfigured`).
- **Security and personal data:** tenant isolation on the server only; member and requester emails and names are new personal data (text only, never logged, fictitious in tests). Responses for emails in use elsewhere are neutral.

## Acceptance criteria

1. A Google account with no store can request one. The platform admin approves it, and the requester becomes that store's admin.
2. A store admin can add, change and remove admins and employees. The last admin is protected. Employees cannot reach Equipe (screen or API).
3. No route returns or changes another store's data (emulator isolation tests for every route).
4. The platform admin never receives store catalog or quote data.
5. Removal, role change and suspension apply on the next request.
6. All checks above pass. Docs are updated.

## Approval

Approved by the developer on 2026-12-16.
