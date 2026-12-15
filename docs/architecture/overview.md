# Architecture overview

| Layer | Location | Notes |
|---|---|---|
| Pages and components | `app/pages`, `app/layouts`, `app/components` | Vue 3 `<script setup>` + TypeScript, Nuxt UI. Browser-rendered (`ssr: false`). UI text in pt-BR. Forms (`ItemForm`, `ModelForm`, `DeleteConfirmation`) take a `save`/`remove` function, so they are tested without storage; the `*Dialog` components wrap them in a modal. Same for the saved-quote editor: `QuoteEditor` takes `save` and `EditQuoteDialog` wraps it, passing `useQuotes().saveQuote`. |
| Domain logic | `shared/` | Pure TypeScript, no Vue or Nuxt imports: `money.ts` (cents, R$ parsing and formatting), `catalog/` (types, names, validation, rules, display labels, stored-data parser), `quotes/` (`types`, `measures` (metres ↔ centimetres, quantity), `phone` (normalise, format, email check), `pricing` (BigInt, half up once per line), `snapshot` (lines from a model or a custom product), `validation` (draft → quote input, untrusted input), `whatsapp` (message text and `wa.me` link), `parse` (stored quotes and draft), `saved` (newest-first order, name/phone filter (a phone typed with +55 also matches), saved quote → editable draft, unchanged-edit check)). |
| Data access | `app/data/` | `CatalogRepository` and `QuoteRepository` interfaces (the API contracts, below; result types in `shared/catalog/results.ts` and `shared/quotes/results.ts`) and `DraftStore` (local only). Since step 3c (ADR 0005): `createApiCatalogRepository` and `createApiQuoteRepository` call `server/api` through `api-client.ts` (Firebase ID token on every request, replies checked with the shared parsers, HTTP errors mapped to failure reasons); `createLocalDraftStore` keeps the draft in `localStorage` through `versioned-store.ts`. Provided by `app/plugins/data.client.ts` (`$catalogRepository`, `$quoteRepository`, `$draftStore`), which also deletes the phase-1 catalog and quotes keys; screens read them through `useCatalog()`, `useQuotes()` and `useDraft()`, and `useStorageStatus()` keeps one status per data set (`catalog`, `quotes`: `loading`/`ok`/`empty`/`loadFailed`; `draft`: the local read status) for the banners (`ServerDataBanner`, `StorageBanner`). |
| Sign-in | `app/plugins/firebase.client.ts`, `app/composables/useAuth.ts`, `app/middleware/auth.global.ts`, `app/pages/login.vue`, `server/middleware/auth.ts` | Firebase Authentication, Google only (popup; Auth emulator when `NUXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` is set). The route guard sends signed-out visitors to `/login` and back through `safeReturnPath` (in-app paths only). "Sair" clears the draft, signs out and reloads on `/login`. On the server, every `/api` path (any case, slashes and dot segments resolved) needs `Authorization: Bearer <ID token>`, verified by the Admin SDK; otherwise `401 { reason: 'unauthenticated' }` before any route runs. The user is kept on `event.context.user`. |
| Hosting | `apphosting*.yaml`, `nuxt.config.ts` | Firebase App Hosting runs the Nuxt server (ADR 0004); security headers come from `routeRules` (they were in `firebase.json` for the retired static Hosting, ADR 0005), plus `Cross-Origin-Opener-Policy: same-origin-allow-popups` for the Google popup. |
| CI | `.github/workflows/backend-tests.yml` | Backend only: server unit tests and the emulator suite (Firestore + Auth) on pull requests and pushes to `main` or `dev` touching backend files. |
| Firebase config | `firebase/`, `firebase.json`, `.firebaserc`, `apphosting.yaml` | Firestore rules and indexes in `firebase/`; files the tools need at the root stay there (`firebase/README.md`, ADR 0004). |
| API | `server/api/`, `server/catalog/` | Nuxt server routes with the Firebase Admin SDK (ADR 0001). Catalog: `GET /api/catalog`, `POST`/`PUT`/`DELETE` under `/api/catalog/items` and `/api/catalog/models` (`docs/features/03b-catalog-api.md`); request parsing in `server/catalog/request.ts`, status mapping in `http.ts`, transactional Firestore store in `firestore-catalog.ts`. Quotes: `GET`/`POST /api/quotes`, `PUT /api/quotes/:id` (`docs/features/03d-quotes-api.md`) in `server/quotes/`; number from `counters/quotes` in the create transaction, total computed on the server. Shared HTTP helpers in `server/http.ts`. Every route requires a sign-in (above). Manual validation: `docs/api/README.md`. |
| Server data access | `server/utils/firestore.ts` | One Admin app for `runtimeConfig.firebase.projectId` (initialised once): `getDb()` (Firestore; emulator when `FIRESTORE_EMULATOR_HOST` is set) and `getAdminAuth()` (token checks; emulator when `FIREBASE_AUTH_EMULATOR_HOST` is set). Server only; the browser never reaches Firestore (deny-all rules, ADR 0004). |
| Tests | `test/unit`, `test/nuxt`, `test/emulator`, `test/e2e` | Vitest (node), Vitest (Nuxt environment), Vitest inside the Firestore and Auth emulators (`npm run test:emulator`, Java 21+; rules, Admin SDK, sign-in, API over HTTP), Playwright (phone 390 px, tablet 820 px, desktop 1280 px) against a production build on port 3100 with both emulators, one test at a time (shared database). `test/e2e/helpers/responsive.ts` checks sideways scroll, 44 px touch targets and controls outside the viewport. Global setup signs in once through the Auth emulator's Google popup and saves the browser state; specs import `test` from `test/e2e/helpers/test.ts`, which clears Firestore and saves the layout catalog (`test/support/sample-catalog.ts`) before each test (`test.use({ layoutCatalog: false })`: empty catalog; `test.use({ signedIn: false })`: signed out). `helpers/backend.ts` seeds and reads Firestore with the Admin SDK. |

## Catalog data-access interface (API contract)

`app/data/catalog-repository.ts`, implemented over `/api/catalog` (`docs/features/03b-catalog-api.md`). Any change to these operations or results must be reported. Changed in step 3c: `onExternalChange` removed; load statuses `reset`, `savingDisabled`, `newerVersion` and failure reasons `savingDisabled`, `dataReset` removed; `loadFailed` and `unauthenticated` added.

| Operation | Success | Failures |
|---|---|---|
| `load()` | `{ status, catalog }`, status `ok`, `empty` (nothing saved yet) or `loadFailed` (server or network unreachable, signed out, or an unexpected reply; empty catalog, and the screen keeps the lists it already shows) | — |
| `saveItem(input, target?)` | the saved `Item` | `invalid` (field errors), `conflict`, `notFound`, `unitLocked` (model names), `saveFailed`, `unauthenticated` |
| `deleteItem(target)` | — | `inUse` (model names), `conflict`, `notFound`, `saveFailed`, `unauthenticated` |
| `saveModel(input, target?)` | the saved `Model` | `invalid`, `conflict`, `notFound`, `saveFailed`, `unauthenticated` |
| `deleteModel(target)` | — | `conflict`, `notFound`, `saveFailed`, `unauthenticated` |

`target` is `{ id, revision }`: the record and the revision the user opened. No `target` creates a record (`POST`, revision 1, ID from Firestore). The server checks names, usage and revisions against the latest data in one transaction. HTTP errors map one to one (`400 invalid`, `404 notFound`, `409 conflict`/`inUse`/`unitLocked`, `401 unauthenticated`); `badRequest`, `notConfigured`, `methodNotAllowed`, other `5xx`, network errors and replies that fail the shared parsers become `saveFailed`. Field errors are kept only when they are strings.

Names are at most 80 characters (`MAX_NAME_LENGTH`, checked in `shared/catalog/validation.ts`, not only in the form). `useCatalog()` wraps the changes: it reloads the lists after each successful change and when the tab becomes visible again, and keeps the banner status in step with every load.

## Quote data-access interface (API contract)

`app/data/quote-repository.ts`, implemented over `/api/quotes` (`docs/features/03d-quotes-api.md`). Any change to these operations or results must be reported (step 3c changes as for the catalog).

| Operation | Success | Failures |
|---|---|---|
| `load()` | `{ status, quotes }`, status `ok`, `empty` or `loadFailed` | — |
| `saveQuote(input, target?)` | the saved `Quote` | `invalid` (`errors`: `QuoteErrors`, at most one message each for `name`, `phone`, `email`, `lines` and `total`; no per-line errors), `conflict`, `notFound`, `saveFailed`, `unauthenticated` |

No `target` creates a quote: the server takes the next number from `counters/quotes` in a transaction (numbers never repeat, across everyone), sets `createdAt` and revision 1. A `target` (`{ id, revision }`, used by the "Orçamento N" dialog) updates the quote and keeps its id, number and `createdAt`. The input is validated again on the server and the total is always computed there from the lines; the screen shows per-line messages from its own draft check (`quoteFromDraft`) before calling the repository.

`DraftStore` (`app/data/draft-store.ts`) is local only and **not** part of the server API: `load()` → `{ status, draft }`; `save(draft)` and `clear()` → `ok`, `reset` (saved after backing up an unreadable stored draft), `saveFailed` or `savingDisabled` (also while the stored draft comes from a newer app version). One draft is shared by every tab of this browser; the last write wins. `useDraft()` reads it once when the app opens and then writes on every change; a failed write shows a non-blocking warning, and if the draft can't be cleared after a save, the page warns not to save the same quote again after a reload. "Sair" clears it.

## Browser storage (`localStorage`)

| Key | Content |
|---|---|
| `orcaflex.catalog`, `orcaflex.quotes` and their `.backup` keys | **Retired in step 3c:** never written; deleted when the app starts. The catalog (`items`, `models`) and quotes (`quotes`, `counters/quotes`) live in Firestore with the same fields (`docs/features/03b-catalog-api.md`, `03d-quotes-api.md`). |
| `orcaflex.draft` | `{ "version": 1, "data": Draft }`. `Draft`: `customer` (`name`, `phone`, `email`, as typed) and `lines` (the same snapshot fields, with `quantityText`, `widthText` and `lengthText` kept as typed, so a half-typed value survives a reload). |
| `orcaflex.draft.backup` | The raw text of the last unreadable `orcaflex.draft` value (one copy). |

Data from the server is untrusted too: the HTTP repositories validate every reply with the same parsers before the screens use it. Stored data is untrusted: `shared/catalog/parse.ts` checks every field (types, cents range, positive integer revisions and quantities, unique IDs, model items that exist), then the same rules as a save (`itemErrors`, `modelErrors`: name length and uniqueness, per-m² items once, no repeated items), and drops unknown fields. Anything that fails is unreadable: it is backed up and the catalog emptied, or, if the backup can't be written, left untouched with saving disabled. Quotes and the draft follow the same rules with their own parser (`shared/quotes/parse.ts`) and their own backup key; an unreadable quotes value empties the list, an unreadable draft starts an empty draft. Each key's status is shown separately, so a problem with one never touches the others. A stored `version` higher than the app knows is not unreadable: the value is left untouched, no backup is written, the data set shows `newerVersion` ("salvo por uma versão mais nova do OrcaFlex… Atualize a página") and nothing is written to that key until a later read finds data this app can read. The app never seeds sample data: a new browser starts with an empty catalog, no quotes and an empty draft.

**Personal data:** customer name, phone and email are stored in Firestore with each saved quote, reachable only through `server/api` by a signed-in person; **any Google account can sign in until step 7**, so the database holds fictitious data only and nothing is deployed to production (ADR 0005). The draft keeps them **unencrypted** in this browser as soon as they are typed, until the quote is saved, cleared or "Sair" is pressed. Tests and fixtures stay fictitious; the server logs no request bodies, tokens or customer data. Besides its own server, the app talks only to Google sign-in and Firebase Authentication (`*.googleapis.com`, the project's `authDomain`; the Auth emulator in tests). Icons ship with the app (`icon` in `nuxt.config.ts`: client bundle, `provider: 'none'`, no Iconify API fallback; checked by `test/e2e/icons.spec.ts`). "Salvar e enviar" opens WhatsApp with the quote summary in the `wa.me` link (built with `encodeURIComponent`; the opened tab's `opener` is cleared).

Rules:

- Money in integer cents; measurements in integer centimetres.
- Business logic stays out of components.
- Never render user-entered content as HTML (no `v-html` with user data).
- Server-only secrets stay in private runtime config; never in `app/`. Create `.env.example` (no values) with the first environment variable.
- Customer personal data: fictitious only in tests and fixtures; never logged.

## Known limitations

- `npm audit` (2026-12-12): 14 transitive issues (13 moderate, 1 high in `tar`). 9 come through Nuxt's build tooling (nuxt, @nuxt/nitro-server, @nuxt/nitro-v3-server, @nuxt/vite-builder, @nuxt/vite-server, nitropack, archiver → readdir-glob → minimatch, and `tar` via nitropack → @vercel/nft → @mapbox/node-pre-gyp), 5 through `@vue/test-utils` (test-only: js-beautify → editorconfig/glob/minimatch); `minimatch` is shared. Build/test-time exposure, not app runtime. `npm audit fix --dry-run` changes no packages even though npm labels `tar`, `@nuxt/vite-builder` and `@nuxt/vite-server` "fix available"; the remaining fixes need `--force`. Do not run `npm audit fix --force` (it downgrades Nuxt). Re-check on every Nuxt update.
- Icons are bundled from `@iconify-json/lucide` at build time. A new icon named only in a file outside `app/**/*.{vue,ts}`, or a new Nuxt UI default icon after an update, must be added to `icon.clientBundle.icons`; otherwise it shows blank (no fallback to the Iconify API).
- `@nuxt/ui` requires 17 `@tiptap/*` peer packages; they are not in the client bundle (checked on the minimal app).
- Nuxt UI's largest controls are 40 px; `app/app.config.ts` raises buttons, inputs, picker options and tabs to 44 px. Re-check after Nuxt UI updates (the responsive E2E helper will fail if a size regresses).
- The E2E off-screen check exempts only controls inside tables; other boxes that scroll sideways on purpose would need to be added.
- **Decided 2026-12-14:** a stored draft version newer than the app knows disables saving the draft and leaves it untouched (see above; still version 1).
- Editing a saved quote: the dialog keeps the copy it opened with, even when the list reloads behind it; saving it after someone else did is refused with `conflict` and what was typed stays on screen. There is no merge: the user cancels and opens the quote again. Saving with no change writes nothing (so it never raises the revision).
- Other people's and other tabs' changes appear only after a change made here or when the tab becomes visible again (no real-time updates). The draft is one shared value per browser: two tabs editing it at once overwrite each other (last write wins).
- **Any Google account can sign in** (ADR 0005) until users and roles (step 7): no production deploy and fictitious data only until then.
- The Firebase web config in `apphosting.dev.yaml` has placeholders until the developer copies the `orca-flex-dev` values from the console (`firebase/README.md`).
- Catalog dialogs and the quote editor still accept a `savingDisabled` prop that the pages no longer set (nothing on the server side disables saving); kept to avoid churn, removable later.
- E2E runs on Chromium only; the phone project uses the iPhone 13 profile (390 px) on Chromium, so real Safari/WebKit is not covered.
- `robots.txt` blocks crawling and pages send `noindex`; the Nuxt server also sends `X-Robots-Tag: noindex, nofollow`. A crawler blocked by `robots.txt` never fetches the page, so it never sees either, and the URL can still be listed from external links. Kept as is: allowing crawling only to deliver `noindex` is not worth it for a private tool.

See `docs/business/spec.md` for the business rules and `docs/decisions/` for decisions.
