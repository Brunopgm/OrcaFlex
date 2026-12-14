# Implementation plan — Step 3: Firestore setup

- Spec: `docs/features/03-firestore.md` (draft)
- Branch: `feat/firestore-setup` (from `feat/quote-screen`)
- Validation risk: **medium** — security configuration (rules, credentials), no user-facing change, no data-access interface change.

## Steps

### 1. Repository configuration — done

`firebase.json`, `.firebaserc`, `firebase/firestore.rules`, `firebase/firestore.indexes.json`, `apphosting.yaml`, `.env.example`, private `runtimeConfig`, `.gitignore`, npm scripts, ADR 0003, this plan and the spec. Dependencies were added in a follow-up commit: `firebase-admin`, and as dev dependencies `firebase-tools` and `@firebase/rules-unit-testing`. Firestore files live in `firebase/` (see `firebase/README.md`).

### 2. Dependencies (run locally, commits the updated `package-lock.json`)

```
npm install firebase-admin
npm install -D firebase-tools @firebase/rules-unit-testing
```

The Firestore emulator needs Java 21 or newer installed on the machine.

### 3. Rules test (TDD) — written, to run locally

- `test/emulator/firestore-rules.test.ts` (reads `firebase/firestore.rules`): with `initializeTestEnvironment({ projectId: 'demo-orcaflex', firestore: { rules } })`, assert that unauthenticated and authenticated contexts fail to read and write `items/x`, `models/x`, `quotes/x`, `counters/quotes` and an arbitrary path.
- `emulator` project in `vitest.config.ts` and script `test:emulator` = `firebase emulators:exec --only firestore --project demo-orcaflex "vitest run --project emulator"`. `npm test` and `test:watch` run only the `unit` and `nuxt` projects, so the regular tests do not need Java. The client SDK `firebase` is a dev dependency (the rules test needs it); the app never imports it.

### 4. Admin SDK access (server only) — written

- `server/utils/firestore.ts`: `getFirestoreFor(projectId)` initialises a named Admin app once (credentials from ADC; `FIRESTORE_EMULATOR_HOST` is read by the SDK), refuses an empty project ID and a second, different project ID (`FirestoreConfigError`); `getDb()` uses `useRuntimeConfig().firebase.projectId`.
- `test/unit/server/firestore.test.ts` (no emulator): empty ID, single initialisation, project switch refused.
- `test/emulator/firestore-admin.test.ts`: a write, read and delete on a throwaway collection; refuses to run without `FIRESTORE_EMULATOR_HOST`.
- No route uses it yet; the catalog API comes in its own step.

### 5. Firebase console (manual, by the developer)

1. Two projects on the Spark plan: `orca-flex` (prod, exists) and `orca-flex-dev` (dev). If the dev ID differs, update the `dev` alias in `.firebaserc`.
2. Firestore in each: Standard edition, `southamerica-east1`, production mode. Done for prod.
3. `firebase login`, `npm run deploy:rules` (dev) and `npm run deploy:rules:prod`; check the rules tab shows deny-all in both.
4. When publishing (after login exists): upgrade to Blaze, create a budget alert, create the App Hosting backend connected to the GitHub repository.

### 6. Documentation and validation

Update `docs/architecture/overview.md` with the server layer, then run `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:emulator`, `npm run build` and the TJ validation.

## Impacts

| Area | Impact |
|---|---|
| API contract | None in this step. |
| Data | New Firestore collections planned (spec); nothing created yet. `localStorage` unchanged. |
| Configuration | New env vars `NUXT_FIREBASE_PROJECT_ID`, `FIRESTORE_EMULATOR_HOST`, `GOOGLE_APPLICATION_CREDENTIALS` (`.env.example`); private runtime config `firebase.projectId`. |
| Security | Deny-all rules; Admin SDK server only; no keys in the repo (`.gitignore` blocks key files); no secrets in `apphosting.yaml`. |
| Cost | Blaze needed only to publish; `minInstances: 0`, `maxInstances: 2`; budget alert required. |
