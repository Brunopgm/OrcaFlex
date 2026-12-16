# Step 3c — deferred review fixes

- Status: deferred (decided 2026-12-15: open the step 3c PR first, fix these next)
- Source: independent step-9 validation and Red Team review of PR `feat/screens-on-api-login` → `dev`, both **APPROVED WITH RESERVATIONS**, no blocking findings.
- Related: `docs/features/03c-screens-on-api-and-login.md`, `docs/decisions/0006-vercel-hosting.md`, `firebase/README.md`.

## Fix next (before relying on the Vercel deployment)

1. **Read the Vercel OIDC token per request, not from shared state** (important; flagged by both reviews)
   - Now: `server/middleware/auth.ts` stores `x-vercel-oidc-token` from every `/api` request, before sign-in is checked, in a module variable (`server/utils/vercel-oidc.ts`); the federated client reads it on each access-token renewal.
   - Risk: if Vercel lets a client-sent `x-vercel-oidc-token` through (its docs do not say), an anonymous request can plant a junk token and Firestore fails for that function instance at the next renewal (outage, no privilege gain: Google checks signature, issuer, audience and the project condition).
   - Fix: take the token from the current request's context (as `@vercel/oidc` `getVercelOidcToken()` does), or at least only after `authenticate` succeeds; add a middleware test.
2. **Refuse emulator mode on real deployments** (important; Red Team I2)
   - Now: with `FIREBASE_AUTH_EMULATOR_HOST` set, the Admin SDK accepts unsigned tokens. Set by mistake on Vercel (e.g. importing a local `.env`) and pointing at a host that answers, sign-in is bypassed. Today it fails closed.
   - Fix: answer `500 notConfigured` when `FIREBASE_AUTH_EMULATOR_HOST` or `FIRESTORE_EMULATOR_HOST` is set and the app runs on Vercel or the project ID does not start with `demo-`.
3. **Erase the draft whenever the session ends** (suggestion; Red Team S3) — **done in step 7** (`app/plugins/firebase.client.ts`, and when access is lost)
   - Now: only "Sair" in the same tab erases `orcaflex.draft`; a sign-out in another tab or an expired session reloads without erasing, so a customer's details can stay for the next person in that browser.
   - Fix: call `$draftStore.erase()` in `app/plugins/firebase.client.ts` before `reloadNuxtApp` on sign-out.
4. **Detect Vercel robustly** (suggestion; validation 3)
   - Now: federation applies only with `VERCEL=1`, which exists only while Vercel's "Automatically expose System Environment Variables" is on; otherwise federation is silently skipped and Firestore fails.
   - Fix: also accept `VERCEL_ENV`; note the setting in `firebase/README.md`.
5. **Outdated docs and comments** (suggestion; validation 2, 4, 5)
   - ~~`firebase/README.md`: a refused token exchange now shows as `serverError`~~ (fixed in step 7).
   - `server/utils/federation.ts` comment and `test/unit/server/federation.test.ts` test name: no "local key file" (keys are blocked); mention `gcloud auth application-default login`.
   - `nuxt.config.ts`: comment still says "App Hosting".
   - ADR 0006 consequences: local work can also use `gcloud auth application-default login`, not only the emulators.
   - `server/utils/vercel-oidc.ts`: `VERCEL_OIDC_TOKEN` exists only at build time / `vercel env pull`; at runtime the token comes from the header.
6. **Tests** (suggestion; validation 7): `getDb()` passes `activeFederation(...)`; a federation error on Vercel reaches the client as `500 notConfigured`.

## Before step 7 (users and roles)

- **Allow only Google sign-ins, and check revocation** (Red Team S1) — **done in step 7** (`server/auth/verify.ts`, `verifyIdToken(token, true)`): check `decoded.firebase.sign_in_provider === 'google.com'` in `server/middleware/auth.ts`; consider `verifyIdToken(token, true)` so disabled users and revoked tokens stop working at once.
- **Preview deployments and the dev database** (both reviews): the documented Workload Identity condition lets every Vercel preview deployment (any pushed branch) read and write `orca-flex-dev`. Decide: add `&& assertion.environment == "production"` as the default, or record previews as accepted in ADR 0006.
- **Content Security Policy for scripts** (Red Team S4): only `frame-ancestors` is set; add `script-src`, `connect-src` and `frame-src` limited to the app, Firebase Auth and Google sign-in.
- **`/LOGIN` in capitals** (Red Team S6, cosmetic): `safeReturnPath` and the route guard compare `/login` case-sensitively; `?redirect=/LOGIN` sends a signed-in user back to the login page. Not an open redirect.
- **`npm audit`** (Red Team S5): advisories for `@grpc/grpc-js`, `tar` and `minimatch` come from versions already on `dev`; no new packages. Re-check on dependency updates.
- **Error logs** (validation 8): server logs print `error.message`; confirm with a real refused exchange that Google's errors never include the subject token.

## Not reviewed

- The real token exchange (Vercel OIDC → Google STS → service account) and the Google Cloud / Vercel setup: only a Vercel deployment can confirm them (`firebase/README.md`).
- Whether Vercel strips a client-sent `x-vercel-oidc-token` header (decides how serious item 1 is).
