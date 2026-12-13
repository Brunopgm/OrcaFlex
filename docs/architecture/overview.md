# Architecture overview

| Layer | Location | Notes |
|---|---|---|
| Pages and components | `app/pages`, `app/layouts`, `app/components` | Vue 3 `<script setup>` + TypeScript, Nuxt UI. Browser-rendered (`ssr: false`). UI text in pt-BR. Forms (`ItemForm`, `ModelForm`, `DeleteConfirmation`) take a `save`/`remove` function, so they are tested without storage; the `*Dialog` components wrap them in a modal. |
| Domain logic | `shared/` | Pure TypeScript, no Vue or Nuxt imports: `money.ts` (cents, R$ parsing and formatting), `catalog/` (types, names, validation, rules, display labels, stored-data parser, sample catalog). Pricing and the name/phone filter come in step 5. |
| Data access | `app/data/` | `CatalogRepository` interface (the future API contract, below). Phase 1: `createLocalCatalogRepository` on `localStorage` through `versioned-store.ts` (ADR 0002). Later: calls to `server/api`. Provided by `app/plugins/catalog.client.ts`; screens read it through `useCatalog()`. |
| API | `server/api/` (Firebase phase) | Nuxt server routes with the Firebase Admin SDK (ADR 0001). |
| Tests | `test/unit`, `test/nuxt`, `test/e2e` | Vitest (node), Vitest (Nuxt environment), Playwright (phone 390 px, tablet 820 px, desktop 1280 px) against a production build on port 3100. `test/e2e/helpers/responsive.ts` checks sideways scroll, 44 px touch targets and controls outside the viewport. |

## Catalog data-access interface (future API contract)

`app/data/catalog-repository.ts`. Any change to these operations or results must be reported.

| Operation | Success | Failures |
|---|---|---|
| `load()` | `{ status, catalog }`, status `empty` (sample seeded), `ok`, `reset` (unreadable data backed up, sample restored) or `savingDisabled` | — |
| `saveItem(input, target?)` | the saved `Item` | `invalid` (field errors), `conflict`, `notFound`, `unitLocked` (model names), `saveFailed`, `savingDisabled`, `dataReset` |
| `deleteItem(target)` | — | `inUse` (model names), `conflict`, `notFound`, `saveFailed`, `savingDisabled`, `dataReset` |
| `saveModel(input, target?)` | the saved `Model` | `invalid`, `conflict`, `notFound`, `saveFailed`, `savingDisabled`, `dataReset` |
| `deleteModel(target)` | — | `conflict`, `notFound`, `saveFailed`, `savingDisabled`, `dataReset` |
| `onExternalChange(callback)` | unsubscribe function | — |

`target` is `{ id, revision }`: the record and the revision the user opened. No `target` creates a record (revision 1, ID from `crypto.randomUUID()`). Every change re-reads the stored catalog first, checks names, usage and revisions against that data, changes only its own record and increases its revision. If that re-read finds unreadable data, it is backed up and the sample restored, and the change is refused with `dataReset` instead of being applied to the sample. Once `savingDisabled` is reached, changes don't touch storage at all until a later `load()` finds readable data (e.g. after another tab restores it).

Names are at most 80 characters (`MAX_NAME_LENGTH`, checked in `shared/catalog/validation.ts`, not only in the form). `useCatalog()` wraps the changes: it refreshes the lists after each one and keeps the storage banner in step with every read (`app/data/storage-status.ts`).

## Phase-1 storage (`localStorage`)

| Key | Content |
|---|---|
| `orcaflex.catalog` | `{ "version": 1, "data": { "items": Item[], "models": Model[] } }`. `Item`: `id`, `name`, `pricingUnit` (`perSquareMeter` \| `perUnit`), `priceCents`, `revision`. `Model`: `id`, `name`, `items` (`{ itemId, quantity }[]`), optional `fixedPriceCents`, `revision`. |
| `orcaflex.catalog.backup` | The raw text of the last unreadable `orcaflex.catalog` value (one copy; a newer one replaces it). |

Stored data is untrusted: `shared/catalog/parse.ts` checks every field (types, cents range, positive integer revisions and quantities, unique IDs, model items that exist) and drops unknown fields. Anything that fails is unreadable: it is backed up and the sample catalog restored, or, if the backup can't be written, left untouched with saving disabled. The quotes key arrives in step 5.

Rules:

- Money in integer cents; measurements in integer centimetres.
- Business logic stays out of components.
- Never render user-entered content as HTML (no `v-html` with user data).
- Server-only secrets stay in private runtime config; never in `app/`. Create `.env.example` (no values) with the first environment variable.
- Customer personal data: fictitious only in tests and fixtures; never logged.

## Known limitations

- `npm audit` (2026-12-12): 14 transitive issues (13 moderate, 1 high in `tar`). 9 come through Nuxt's build tooling (nuxt, @nuxt/nitro-server, @nuxt/nitro-v3-server, @nuxt/vite-builder, @nuxt/vite-server, nitropack, archiver → readdir-glob → minimatch, and `tar` via nitropack → @vercel/nft → @mapbox/node-pre-gyp), 5 through `@vue/test-utils` (test-only: js-beautify → editorconfig/glob/minimatch); `minimatch` is shared. Build/test-time exposure, not app runtime. `npm audit fix --dry-run` changes no packages even though npm labels `tar`, `@nuxt/vite-builder` and `@nuxt/vite-server` "fix available"; the remaining fixes need `--force`. Do not run `npm audit fix --force` (it downgrades Nuxt). Re-check on every Nuxt update.
- `@nuxt/ui` requires 17 `@tiptap/*` peer packages; they are not in the client bundle (checked on the minimal app).
- Nuxt UI's largest controls are 40 px; `app/app.config.ts` raises buttons, inputs, picker options and tabs to 44 px. Re-check after Nuxt UI updates (the responsive E2E helper will fail if a size regresses).
- The E2E off-screen check exempts only controls inside tables; other boxes that scroll sideways on purpose would need to be added.
- **Decide in step 5:** a stored version newer than the app knows (`version > schema.version`) is treated as unreadable, as the spec says. When the format first changes to version 2, a tab still running the older app would back up the v2 data and restore the v1 sample, and with a single backup a second reset would overwrite that copy. Before introducing version 2, make a newer version disable saving instead of resetting.
- E2E runs on Chromium only; the phone project uses the iPhone 13 profile (390 px) on Chromium, so real Safari/WebKit is not covered.
- `robots.txt` blocks crawling and pages send `noindex`. A crawler blocked by `robots.txt` never fetches the page, so it never sees `noindex`, and the URL can still be listed from external links. When hosting is chosen, decide between allowing crawling with an `X-Robots-Tag: noindex` header, or keeping `Disallow: /` and accepting this limitation.

See `docs/business/spec.md` for the business rules and `docs/decisions/` for decisions.
