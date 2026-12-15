# Implementation plan — Step 3c: Screens on the API, with Google login

- Spec: `docs/features/03c-screens-on-api-and-login.md` (approved 2026-12-15)
- Branch: `feat/screens-on-api-login` (from `dev` = `origin/dev` at `fabce3b`)
- Validation risk: **high**: adds authentication, changes both data-access interfaces, moves personal data reads to a shared server, retires the static deploy.

## Assumptions and exclusions

- The Firebase console setup (Google provider on, authorized domains) is done by hand by the developer on `orca-flex-dev`; nothing here touches the real projects. All automated tests use the emulators (`demo-orcaflex`).
- Exclusions as in the spec: no allowlist/roles, no other providers, draft not moved, no import, no real-time listeners, no production deploy.
- Each step starts with a failing test where it adds behaviour (TDD), and ends with `npm run lint`, `npm run typecheck` and `npm test` green. One commit per step.

## Steps

### 1. Configuration and dependencies (no behaviour change)

- `firebase` moves from `devDependencies` to `dependencies` (the app now imports it).
- `nuxt.config.ts`: `runtimeConfig.public.firebase` (`apiKey`, `authDomain`, `projectId`, `appId`, `authEmulatorHost`); `routeRules['/**'].headers` with the headers from `firebase.json` + `Cross-Origin-Opener-Policy: same-origin-allow-popups`; `X-Robots-Tag` kept.
- `firebase.json`: add `emulators.auth` (127.0.0.1:9099); remove the `hosting` block. Delete `.github/workflows/firebase-hosting-merge.yml` and `firebase-hosting-pull-request.yml`.
- `package.json` scripts: `emulators` and `test:emulator` run `--only firestore,auth`; `generate` removed.
- `.env.example`: `NUXT_PUBLIC_FIREBASE_*`, `NUXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST` (no values). `apphosting.dev.yaml`: public web config of `orca-flex-dev` as `BUILD` + `RUNTIME` variables (filled by the developer from the console; placeholders until then). `apphosting.prod.yaml`: unchanged (no production before step 7).
- `.github/workflows/backend-tests.yml`: emulator job starts the Auth emulator too.
- Checks: `npm run build` (headers present in `.output` route rules), `npm run lint`, `typecheck`.
- Acceptance: app still builds and runs as before; `firebase emulators:start` starts both emulators.

### 2. Server authentication (TDD)

- `server/utils/firebase-admin.ts` (tentative name; or extend `server/utils/firestore.ts`): one Admin app shared by `getDb()` and new `getAdminAuth()`; the Auth emulator is used when `FIREBASE_AUTH_EMULATOR_HOST` is set.
- `server/auth/verify.ts`: `authenticate(header, verifier)` → `{ ok: true, user: { uid, email } }` or `{ ok: false }`. Accepts only `Bearer <token>`; any verifier error → not authenticated; logs only the Firebase error code.
- `server/middleware/auth.ts`: for paths under `/api/` returns `401 { reason: 'unauthenticated' }`; otherwise sets `event.context.user`. Non-API paths (the SPA) pass.
- `server/http.ts`: `ServerReason` gains `unauthenticated` (401); defensive `savingDisabled`/`dataReset` entries removed with step 4.
- Tests: `test/unit/server/auth.test.ts` (no header, wrong scheme, empty token, verifier throws, expired, valid); `test/emulator/helpers/server.ts` gets `signIn()` (Auth emulator REST `accounts:signUp`, fictitious user) and `call()` sends the token; new `test/emulator/auth-api.test.ts` (every catalog and quote route + an unknown `/api` path: no token, malformed token, token for another project → `401`; valid → as before); existing `catalog-api` and `quotes-api` tests sign in first.
- Checks: `npm test`, `npm run test:emulator`.
- Acceptance: no `/api` request succeeds without a valid ID token; all existing API tests still pass with one.

### 3. Client sign-in and login page (TDD)

- `app/plugins/firebase.client.ts`: initialises the Firebase app and Auth from public runtime config; connects to the Auth emulator when configured; provides `$auth`.
- `app/composables/useAuth.ts`: `user` (name, email), `ready` (initial session restored), `signInWithGoogle()` (popup), `signOut()`, `idToken()`.
- `app/utils/return-path.ts`: accepts only paths starting with a single `/` (no `//`, no scheme, no backslash); otherwise `/orcamentos`.
- `app/middleware/auth.global.ts`: waits for `ready`; signed out → `/login?redirect=…`; signed in on `/login` → return path.
- `app/pages/login.vue` (own layout `app/layouts/auth.vue`, pt-BR): "Entrar com Google", busy state, error message for closed/blocked popup.
- `AppNavigation.vue`: user name/email (as text) and "Sair" (signs out, clears the draft, goes to `/login`).
- Tests: `test/unit/return-path.test.ts`; `test/nuxt/login-page.test.ts` (idle, busy, failure; `useAuth` mocked); navigation test for "Sair" calling sign-out and draft clear.
- Acceptance: signed-out visits end on `/login`; sign-in returns to the asked page; no open redirect.

### 4. Data-access contracts (interface change, reported)

- `shared/catalog/results.ts`: `CatalogFailure` drops `savingDisabled` and `dataReset`, adds `unauthenticated`. `shared/quotes/results.ts` follows.
- `app/data/catalog-repository.ts`, `quote-repository.ts`: `onExternalChange` removed; `load()` status `RemoteLoadStatus = 'ok' | 'empty' | 'loadFailed'`.
- `app/data/storage-status.ts`: catalog and quotes statuses `loading | ok | empty | loadFailed`; draft keeps `ReadStatus`. `savingBlocked` used only for the draft.
- `app/data/failure-messages.ts`: new texts from the spec (`conflict`, `notFound`, `saveFailed`, `unauthenticated`; quote edit `notFound`).
- Type errors from this step are fixed in step 6, so steps 4–6 land as one commit if typecheck cannot pass in between.
- Tests: `test/unit/data/failure-messages.test.ts`, `storage-status.test.ts` updated.

### 5. HTTP repositories (TDD)

- `app/data/api-client.ts` (implemented with an injected `fetch` rather than `$fetch`; see the spec): `apiRequest(fetch, getToken, method, path, body?)` → `{ status, body }` or network error; adds `Authorization: Bearer`; maps status/`reason` → result (`invalid` with `errors`, `inUse`/`unitLocked` with `models`, `401` → `unauthenticated`, other `4xx`/`5xx`/network → `saveFailed`).
- `app/data/api-catalog-repository.ts`: `load` (`GET /api/catalog`; empty lists → `empty`; failure → `loadFailed` and empty catalog), `saveItem`/`saveModel` (POST/PUT with `revision`), `deleteItem`/`deleteModel` (`DELETE ?revision=N`).
- `app/data/api-quote-repository.ts`: `load` (`GET /api/quotes`), `saveQuote` (POST/PUT). The input is still checked by the screens; the server re-validates.
- Responses are validated before use (`parseCatalog`/`parseQuotes` from `shared/`); a malformed body → `loadFailed`/`saveFailed`.
- Tests: `test/unit/data/api-catalog-repository.test.ts`, `api-quote-repository.test.ts` with a fake fetch: every status and reason, network error, token header, revision in body/query.

### 6. Wire the screens

- `app/plugins/storage.client.ts` → `app/plugins/data.client.ts`: API repositories + local `DraftStore`; on start, removes `orcaflex.catalog`, `orcaflex.quotes` and their `.backup` keys.
- `useCatalog()` / `useQuotes()`: no external-change subscription; reload on `visibilitychange` (visible) and after each change; first load only when signed in.
- `StorageBanner.vue`: draft states as today; catalog/quotes `loadFailed` banner with "Tentar de novo" (calls `refresh`).
- Pages and components: remove `savingDisabled` plumbing for catalog and quotes (`cadastros.vue`, `orcamentos.vue`, catalog dialogs/forms, `EditQuoteDialog`, `QuoteActions`, `QuoteEditor`); keep what the draft needs.
- `app/layouts/default.vue`: banners for `loadFailed`.
- Delete: `local-catalog-repository.ts`, `local-quote-repository.ts`, `external-change.ts` (if only they use it) and their tests; `versioned-store.ts` and `fake-storage.ts` stay for the draft.
- Tests: affected `test/nuxt` tests updated (props removed, banner states); `test/nuxt/app.test.ts` with a mocked signed-in user.
- Checks: `npm run lint`, `typecheck`, `test`, `build`.

### 7. End-to-end on emulators

- `playwright.config.ts`: `webServer` runs `firebase emulators:exec --only firestore,auth --project demo-orcaflex` around the built server with emulator env vars; `workers: 1` and `fullyParallel: false` (one shared database).
- `test/e2e/helpers/test.ts`: before each test, clear Firestore and Auth through the emulator REST endpoints; seed the layout catalog through the API; signed-in state from `globalSetup`, which signs in once through the Auth emulator's Google popup (fictitious account) and saves `storageState` with IndexedDB.
- Specs: catalog/quote journeys unchanged in intent; `storage.spec.ts` and `quote-storage.spec.ts` keep only the draft cases; multi-tab cases become "save in context A, switch back to B → list reloads"; new `auth.spec.ts` (signed-out → login → back to page; "Sair" clears the draft and returns to login; no `/api` data without sign-in).
- Checks: `npm run test:e2e`.
- Risk: serial E2E is slower; acceptable for now.

### 8. Docs and final checks

- New ADR `docs/decisions/0005-screens-on-api-and-google-login.md`; status notes on 0002 and 0003 ("superseded by 0005").
- Update `docs/business/spec.md` (§5 Sair, §6 storage, §7, §8 roadmap 3c and 6), `docs/architecture/overview.md` (layers, interfaces, storage table, personal data, external requests), `docs/api/README.md` and both Postman collections (Bearer token, `401`), `firebase/README.md` (console setup, Auth emulator), `.tj/project-spec.md`, `README.md`.
- Run: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:emulator`, `npm run test:e2e`. Report only what was run.
- Then the TJ validation skill (review against spec, security checklist).

### 9. Vercel hosting (added 2026-12-15, ADR 0006)

- Credentials by Workload Identity Federation (key creation is blocked by the organisation): `server/utils/federation.ts` (settings parsing, `IdentityPoolClient` options), `server/utils/vercel-oidc.ts` (token from `x-vercel-oidc-token`, captured by the API middleware, or `VERCEL_OIDC_TOKEN`), `server/utils/firestore.ts` (federated `@google-cloud/firestore` client with `authClient`; Admin app for Auth). `@google-cloud/firestore` and `google-auth-library` become direct dependencies (already installed through `firebase-admin`).
- `nuxt.config.ts`: private `runtimeConfig.firebase.federation`; `nitro.vercel.functions.regions: ['gru1']`.
- Remove `apphosting*.yaml`; `backend-tests.yml` paths; `.env.example` (name only).
- Tests: `test/unit/server/federation.test.ts` (settings parsing, exchange options, token source, client created once). The exchange itself can only be checked on Vercel. Check `NITRO_PRESET=vercel npm run build` writes `regions: ["gru1"]` and the security headers into `.vercel/output`.
- Docs: ADR 0006, ADR 0004 status, README, `firebase/README.md` (service account, Vercel variables, authorized domain), architecture overview, business spec, project spec.

## Impacts

| Area | Impact |
|---|---|
| API contract | Every `/api` route: new `401 { reason: 'unauthenticated' }` without a valid `Authorization: Bearer` Firebase ID token. Nothing else changes. |
| Data-access interface | `onExternalChange` removed; `load()` status `ok \| empty \| loadFailed`; failure reasons `savingDisabled`, `dataReset` removed, `unauthenticated` added (catalog and quotes). `DraftStore` unchanged. |
| `localStorage` | `orcaflex.catalog`, `orcaflex.quotes` and backups deleted on start and never written; `orcaflex.draft` unchanged (v1), cleared on "Sair". Firebase Auth session in IndexedDB. |
| Configuration | Public Firebase web config (not secret); Auth emulator; headers move to Nuxt; static Hosting and its workflows removed; Vercel hosting in `gru1`, Firestore by Workload Identity Federation, no key (step 9). |
| Security / personal data | Authentication on all API routes. Any Google account accepted (accepted risk): fictitious data only, no production deploy until step 7. No tokens or customer data logged. New outbound requests to Google/Firebase Auth. Open-redirect guard on login return path. |

## Acceptance criteria

- Signed-out users cannot see any page except `/login` or get any `/api` data.
- Signing in with Google (emulator in tests, real provider on `orca-flex-dev`) shows the shared catalog and quotes from Firestore; saves, edits and deletes behave as before, with server-assigned quote numbers.
- The draft survives a reload and is cleared by "Sair".
- All checks listed in step 8 pass.

## Approval

Awaiting developer approval.
