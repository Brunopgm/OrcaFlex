# Feature spec — Step 3c: Screens on the API, with Google login

- Status: **approved** 2026-12-15 (decisions taken in chat); plan `docs/plans/03c-screens-on-api-and-login-plan.md`.
- Roadmap steps: 3 (Firestore), part c, merged with 6 (Login). Depends on 3b (`docs/features/03b-catalog-api.md`) and 3d (`docs/features/03d-quotes-api.md`). Reference branch: `origin/dev` at `fabce3b`.
- Decisions: `docs/decisions/0001-nuxt-single-app.md`, `0004-firebase-app-hosting.md`, `0005-screens-on-api-and-google-login.md`, `0006-vercel-hosting.md`. Supersedes `0002-phase-1-local-storage.md` (for the catalog and quotes) and `0003-phase-1-static-hosting.md`. **Amended 2026-12-15 after validation:** hosting moves to Vercel (ADR 0006) instead of App Hosting.

## Problem and outcome

The catalog and quotes API (3b, 3d) work on Firestore, but the screens still read and write the browser's `localStorage`, and the API is open to anyone who can reach it. This step:

1. switches the Cadastros and Orçamentos screens to `server/api` (HTTP implementations of `CatalogRepository` and `QuoteRepository`);
2. adds a login page with **Firebase Authentication, Google sign-in only**, and makes every `/api` route require a signed-in user.

Done means: a person signs in with Google, the catalog and saved quotes they see come from Firestore and are the same in every browser and device, and nothing in `/api` answers without a valid sign-in.

## Decisions (taken in chat, 2026-12-15)

| Topic | Decision |
|---|---|
| Old `localStorage` data | **Ignored.** The catalog and saved quotes from phase 1 (beta) are not imported; users know they are gone. Quote numbers restart at 1 on the server. The local catalog and quote repositories are removed. Leftover keys `orcaflex.catalog`, `orcaflex.quotes` and their backups are removed from the browser on first start (closes the "Moving to Firebase" open point in `docs/business/spec.md` §6). |
| Switch | **Hard switch**, no `local`/`api` flag: the app is not published to end users yet. |
| Hosting | The static Firebase Hosting deploy (`nuxt generate`, `firebase-hosting-*.yml`) is retired. The app and its API run on **Vercel** (`https://orca-flex-sigma.vercel.app/`, ADR 0006; amended 2026-12-15, replacing App Hosting): Node functions in `gru1`; Firestore through Workload Identity Federation with Vercel's OIDC tokens (no service-account key; the organisation forbids them). |
| Login | Firebase Authentication, **Google provider only**, sign-in with a popup. |
| Who may sign in | **Any Google account** (decided 2026-12-15). Every signed-in user sees and edits the same catalog and quotes (one business). See "Security and personal data" for the accepted risk and its limits. |
| Draft | Stays in `localStorage` (`orcaflex.draft`), per device, as decided in 3d. **Cleared on "Sair"**, so the next person on the same browser does not see the previous customer. |

## Behaviour

### Login

- New page `/login` ("Entrar com Google"). Every other page requires a signed-in user: a route middleware sends a signed-out visitor to `/login`, and after signing in returns them to the page they asked for (only same-app paths are accepted as the return target).
- While Firebase restores a previous session on page load, pages show a loading state instead of flashing the login page.
- Popup closed or blocked → message on the login page ("Não foi possível entrar. Tente de novo; se nada abrir, permita pop-ups para este site."). Nothing else changes.
- "Sair" (hidden in phase 1, `docs/business/spec.md` §5) appears in the navigation with the user's name/email; it signs out of Firebase, clears the draft and goes to `/login`.
- The session lasts as Firebase keeps it (refresh token in the browser's IndexedDB); ID tokens refresh automatically.

### Server authentication

- Server middleware on `/api/**`: reads `Authorization: Bearer <Firebase ID token>`, verifies it with the Admin SDK (`verifyIdToken`, signature, expiry, audience = the project). Missing or invalid → `401 { reason: 'unauthenticated' }`, before any route runs.
- The decoded user (`uid`, `email`) is attached to the request context for later steps (roles in step 7). This step does not store it on records.
- The JSON fallbacks (`404`, `405`) also require sign-in, so unknown paths reveal nothing to signed-out callers.

### Screens on the API

- `createApiCatalogRepository` and `createApiQuoteRepository` (in `app/data/`) call the existing routes through `api-client.ts`, adding the ID token to each request. Implemented with an injected `fetch` (the browser's `window.fetch`) instead of `$fetch` (amended during implementation): every status, including errors, comes back as a plain reply to map, with no thrown errors to unwrap, and tests pass a fake `fetch`.
- HTTP errors map one to one to the existing failure reasons (`invalid`, `conflict`, `notFound`, `inUse`, `unitLocked`). `badRequest`, `notConfigured`, `methodNotAllowed`, any `5xx` and network errors → `saveFailed`. `401` → new reason `unauthenticated`.
- `load()` → status `ok` or `empty`, or new status **`loadFailed`** (server or network unreachable) or **`unauthenticated`** (HTTP 401; added after validation) or **`serverError`** (an error status or unexpected reply; added 2026-12-15, so a server fault is not shown as a connection problem): the screen keeps whatever it already showed and a banner says the data could not be loaded, with its own explanation ("Sem conexão com o servidor…", "O servidor encontrou um erro…", "Sua sessão expirou…") and "Tentar de novo". A failed save says "sem conexão ou erro no servidor".
- Refresh: there are no `storage` events over HTTP. The lists reload when the tab becomes visible again (`visibilitychange`), after each change made here and after a save refused as stale (`conflict`, `notFound`). The catalog is listed by name (Firestore ids are random, so creation order is not kept; amended during implementation). Staleness between users is caught by the revision check (`conflict`), as today.
- Saving keeps what was typed on screen after any failure (unchanged).
- pt-BR messages lose the "neste navegador / em outra aba" wording where it no longer fits (for example `conflict`: "foi alterado por outra pessoa ou em outra aba"; `saveFailed`: "Não foi possível salvar. Verifique a conexão e tente de novo. O que você digitou foi mantido."; `unauthenticated`: "Sua sessão expirou. Entre de novo; o que você digitou foi mantido.").

## Interface changes (to report)

| Change | Detail |
|---|---|
| `CatalogRepository` / `QuoteRepository` | `onExternalChange` removed (replaced by reload on visibility). `load()` status becomes `'ok' \| 'empty' \| 'unauthenticated' \| 'serverError' \| 'loadFailed'`. Failure reasons `savingDisabled` and `dataReset` removed (they described unreadable `localStorage`); `unauthenticated` added. |
| `DraftStore` | Still `localStorage`. New `erase()` (after validation): removes `orcaflex.draft` and `orcaflex.draft.backup` whatever their state; "Sair" calls it. |
| `localStorage` | Keys `orcaflex.catalog`, `orcaflex.quotes` and their `.backup` keys are no longer written and are deleted on start. `orcaflex.draft` unchanged (version 1). Firebase Auth adds its own IndexedDB entries. |
| `server/api` | Every route now returns `401 { reason: 'unauthenticated' }` without a valid `Authorization: Bearer` ID token. No other path, method, payload or error changes. |
| Storage banners | `StorageBanner` keeps only the draft states; catalog and quotes get a `loadFailed` banner. |

## Configuration

| Setting | Where | Notes |
|---|---|---|
| Firebase web config (`apiKey`, `authDomain`, `projectId`, `appId`) | `runtimeConfig.public.firebase` (`NUXT_PUBLIC_FIREBASE_*`), Vercel project environment variables, `.env.example` (names only) | **Public by design** (identifies the project, grants nothing; access is checked on the server). Not a secret. |
| Federation settings | `runtimeConfig.firebase.federation` (`NUXT_FIREBASE_FEDERATION_PROJECT_NUMBER`, `_POOL_ID`, `_PROVIDER_ID`, `_SERVICE_ACCOUNT`), Vercel only | **Not secret** (they name Google Cloud resources). Empty locally (emulators). The Vercel OIDC token is a short-lived credential: never logged. |
| `FIREBASE_AUTH_EMULATOR_HOST` | `.env.example`, test scripts | Local and test runs use the Auth emulator (port 9099) with `demo-orcaflex`; the browser connects to it when `NUXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` is set. |
| Firebase console (manual, per project) | `orca-flex-dev`, later `orca-flex` | Enable the Google provider; add `orca-flex-sigma.vercel.app` to "Authorized domains"; create the service account, the Workload Identity pool and provider for Vercel, and turn on OIDC Federation in Vercel. Documented in `firebase/README.md`. |
| `firebase.json` | `emulators.auth` (9099) added; `hosting` block removed. | |
| Security headers | `nuxt.config.ts` `routeRules` | The headers `firebase.json` set for static Hosting (`nosniff`, `X-Frame-Options`, `frame-ancestors`, `Referrer-Policy`, `X-Robots-Tag`) move to the Nuxt server, plus `Cross-Origin-Opener-Policy: same-origin-allow-popups` for the Google popup. |

## Security and personal data

- **Accepted risk (decided 2026-12-15):** any Google account can sign in and read every saved quote, which holds customer name, phone and email. Therefore, until step 7 (users and roles) limits access: Firestore holds **fictitious data only**, the API runs only on the emulators and on `orca-flex-dev` (served at `https://orca-flex-sigma.vercel.app/`), and **the production Firebase project `orca-flex` is not used**.
- On Vercel, Firestore access uses Workload Identity Federation (ADR 0006): no Google key exists; Vercel's short-lived OIDC token, accepted only for this Vercel project, lets the server act as a service account with only the Firestore role. The token is never logged. Missing or malformed settings give `500 notConfigured`.
- ID tokens are verified on the server for every `/api` request; the browser never gets Firestore access (rules stay deny-all, Admin SDK only).
- Tokens, request bodies and customer data are never logged; auth failures log only the error code.
- The app now talks to Google sign-in and Firebase Auth endpoints (`*.googleapis.com`, the project's `authDomain`); the architecture note "the app makes no request to other sites" is updated accordingly.
- The login return path is restricted to in-app paths (no open redirect).
- User names and emails from Google are shown as text, never as HTML.

## Out of scope

- Allowlists, users collection, roles and permissions (step 7); recording who created or edited a quote.
- Other sign-in providers (email/password, Apple, etc.).
- Moving the draft to the server.
- Importing phase-1 `localStorage` data.
- Real-time updates (Firestore listeners); deploying to production.

## Tests

- **Unit:** HTTP repositories with a mocked `$fetch` (every status → result, network error, token header); error-to-message mapping; return-path check; auth middleware (missing header, bad scheme, invalid/expired token → `401`; valid → user on context) with a mocked verifier.
- **Nuxt (component):** login page states (idle, signing in, popup failed); navigation shows "Sair" and the user; `loadFailed` banner and retry.
- **Emulator (`npm run test:emulator`, now Firestore + Auth emulators):** every catalog and quote route without a token, with a malformed token and with a valid emulator token; existing API tests sign in first.
- **E2E (Playwright, phone/tablet/desktop):** run against the built server with both emulators; each test signs in through the Auth emulator and starts from an empty Firestore. Existing catalog and quote journeys move to the API; new: signed-out visit → `/login` → Google (emulator) → back to the page; "Sair" clears the draft; data saved in one browser context appears in another; the multi-tab specs move from storage events to reload-on-visibility.
- Specs for unreadable/newer `localStorage` catalog and quotes are removed; the draft ones stay.

## Docs to update

`docs/business/spec.md` (§5 "Sair", §6 storage, §8 roadmap 3c/6), `docs/architecture/overview.md`, `docs/api/README.md` and Postman collections (Bearer token), `firebase/README.md`, `.tj/project-spec.md`, new ADR `0005-screens-on-api-and-google-login.md`, `README.md`.

## Open questions

None blocking. Assumptions to confirm on review: the draft stays local and is cleared on "Sair"; refresh on tab visibility (no real-time listeners).
