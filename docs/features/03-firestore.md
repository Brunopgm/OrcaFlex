# Feature spec — Step 3: Firestore setup

- Status: **draft**, 2026-12-13, from decisions taken in chat; to be confirmed in TJ brainstorming before the server routes are built.
- Roadmap step: 3 (depends on 1)
- Business rules: `docs/business/spec.md` (section 7). Decisions: `docs/decisions/0001-nuxt-single-app.md`, `0002-phase-1-local-storage.md`, `0003-phase-1-static-hosting.md`, `0004-firebase-app-hosting.md`.

## Problem and outcome

Prepare the Firebase project and the repository so the next steps can move the catalog and quotes from `localStorage` to Firestore through Nuxt server routes, without the browser ever accessing the database directly.

This step delivers configuration only: no `server/api` routes, no screen changes, no change to the data-access interfaces.

## Decisions

| Topic | Decision |
|---|---|
| Database | Cloud Firestore, **Standard edition** (has the daily free quota), `(default)` database. |
| Location | `southamerica-east1` (São Paulo). Cannot be changed after creation. |
| Start mode | **Production mode**. Rules deny all client access (`firebase/firestore.rules`). |
| Access | Only from Nuxt server routes with the Firebase Admin SDK, which bypasses rules. The browser never gets Firestore credentials or config. |
| Hosting | Firebase App Hosting (ADR 0003). Server routes run on Node, never an edge runtime. |
| Credentials | Application Default Credentials: the App Hosting backend's service account in production; locally, the emulator (no credentials) or a key file outside the repo pointed to by `GOOGLE_APPLICATION_CREDENTIALS`. No private key in environment variables or in the repo. |
| Local development | Firestore emulator with the `demo-orcaflex` project ID (demo projects never reach real Firebase services). |
| Projects | `orca-flex-dev` for development and shared testing, `orca-flex` for production. Same Firestore settings and rules in both; no data is copied between them. |
| Billing | Develop on the free Spark plan with the emulator. Switch to Blaze only to publish, and set a budget alert at the same time. |
| Data | Until login exists (step 6), only fictitious data, and nothing is published. |

## Files

| File | Purpose |
|---|---|
| `firebase.json` | Phase 1 static Hosting (ADR 0003), Firestore rules and indexes files, emulator ports (Firestore 8080, UI 4000). |
| `.firebaserc` | Aliases `dev` = `orca-flex-dev` (default) and `prod` = `orca-flex`. `npm run deploy:rules` targets dev; `npm run deploy:rules:prod` targets prod. The emulator always runs with `--project demo-orcaflex`. |
| `firebase/firestore.rules` | Deny all reads and writes. |
| `firebase/firestore.indexes.json` | Composite indexes, versioned (none yet). |
| `apphosting.yaml` | App Hosting run settings: `minInstances: 0`, `maxInstances: 2`. No secrets. |
| `.env.example` | `NUXT_FIREBASE_PROJECT_ID`, `FIRESTORE_EMULATOR_HOST`, `GOOGLE_APPLICATION_CREDENTIALS`, without values. |
| `nuxt.config.ts` | Private `runtimeConfig.firebase.projectId` (server only). |
| `.gitignore` | Firebase logs, emulator exports, service-account key files. |
| `package.json` | Scripts `emulators` and `deploy:rules`. |

## Collections (planned shape; confirmed when each repository is implemented)

Mirrors the `localStorage` records in `docs/architecture/overview.md`; field names stay the same so the shared domain code is reused.

| Collection | Document | Notes |
|---|---|---|
| `items` | `name`, `pricingUnit`, `priceCents`, `revision` | Implemented in step 3b (`docs/features/03b-catalog-api.md`): uniqueness checked in a transaction that re-reads the catalog, so no `nameKey` field. |
| `models` | `name`, `items` (`{ itemId, quantity }[]`), `fixedPriceCents?`, `revision` | Blocked item delete and unit change checked in the same transaction. |
| `quotes` | `number`, `createdAt`, `customer { name, phone, email? }`, `lines` (price snapshot), `totalCents`, `revision` | Personal data. `phone` stored as digits. |
| `counters/quotes` | `lastNumber` | Quote number taken in a transaction: fixes phase 1's accepted risk of duplicate numbers. |

Revisions keep the phase-1 meaning: a save is refused when the stored revision differs from the one the user opened (checked inside a transaction).

## Tests

- Rules test with `@firebase/rules-unit-testing` against the emulator: an unauthenticated and an authenticated client can neither read nor write `items`, `models`, `quotes` or any other path.
- Server routes (later steps) tested against the emulator; Postman only for manual exploration.

## Open questions

1. The saved-quotes filter matches part of the phone or name. Firestore has no substring search: filter on the server over the user's quotes (fine at this scale), or change the rule to "starts with"? Decide in step 5b or in the quotes API step.
2. ~~Separate Firebase projects for development and production?~~ Decided 2026-12-14: two projects, `orca-flex-dev` (development) and `orca-flex` (production), plus the emulator (`demo-orcaflex`) for local work and tests.
3. Confirm App Hosting supports `southamerica-east1` when creating the backend; otherwise choose the nearest supported region (Firestore stays in São Paulo).
