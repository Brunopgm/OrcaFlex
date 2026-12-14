# Architecture overview

| Layer | Location | Notes |
|---|---|---|
| Pages and components | `app/pages`, `app/layouts`, `app/components` | Vue 3 `<script setup>` + TypeScript, Nuxt UI. Browser-rendered (`ssr: false`). UI text in pt-BR. Forms (`ItemForm`, `ModelForm`, `DeleteConfirmation`) take a `save`/`remove` function, so they are tested without storage; the `*Dialog` components wrap them in a modal. |
| Domain logic | `shared/` | Pure TypeScript, no Vue or Nuxt imports: `money.ts` (cents, R$ parsing and formatting), `catalog/` (types, names, validation, rules, display labels, stored-data parser, sample catalog), `quotes/` (`types`, `measures` (metres ↔ centimetres, quantity), `phone` (normalise, format, email check), `pricing` (BigInt, half up once per line), `snapshot` (lines from a model or a custom product), `validation` (draft → quote input, untrusted input), `whatsapp` (message text and `wa.me` link), `parse` (stored quotes and draft)). The name/phone filter comes in step 5b. |
| Data access | `app/data/` | `CatalogRepository` and `QuoteRepository` interfaces (the future API contracts, below) and `DraftStore` (local only). Phase 1: `createLocalCatalogRepository`, `createLocalQuoteRepository` and `createLocalDraftStore` on `localStorage` through `versioned-store.ts` (ADR 0002). Later: calls to `server/api`. Provided by `app/plugins/storage.client.ts` (`$catalogRepository`, `$quoteRepository`, `$draftStore`); screens read them through `useCatalog()`, `useQuotes()` and `useDraft()`, and `useStorageStatus()` keeps one storage status per data set (`catalog`, `quotes`, `draft`) for the banners. |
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

## Quote data-access interface (future API contract)

`app/data/quote-repository.ts`. Any change to these operations or results must be reported.

| Operation | Success | Failures |
|---|---|---|
| `load()` | `{ status, quotes }`, status `empty`, `ok`, `reset` (unreadable data backed up, list emptied) or `savingDisabled` | — |
| `saveQuote(input, target?)` | the saved `Quote` | `invalid` (`errors`: `QuoteErrors`, at most one message each for `name`, `phone`, `email`, `lines` (no lines, an invalid line or a line over the limit) and `total` (over the limit); no per-line errors), `conflict`, `notFound`, `saveFailed`, `savingDisabled`, `dataReset` |
| `onExternalChange(callback)` | unsubscribe function | — |

No `target` creates a quote: number = highest stored number + 1 (from the data re-read just before saving, so two tabs never reuse a number), `createdAt` = now, revision 1. A `target` (`{ id, revision }`, used from step 5b) updates the quote and keeps its id, number and `createdAt`. The input is validated again (`quoteInputErrors`, untrusted input; the screen shows per-line messages from its own draft check, `quoteFromDraft`, before calling the repository) and the total is always computed by the repository from the lines, never taken from the caller. Unreadable data found by that re-read is backed up and the list emptied, and the save is refused with `dataReset`. `savingDisabled` works as for the catalog.

`DraftStore` (`app/data/draft-store.ts`) is local only and **not** part of the server API: `load()` → `{ status, draft }`; `save(draft)` and `clear()` → `ok`, `reset` (saved after backing up an unreadable stored draft), `saveFailed` or `savingDisabled`. One draft is shared by every tab; the last write wins. `useDraft()` reads it once when the app opens and then writes on every change; a failed write shows a non-blocking warning.

## Phase-1 storage (`localStorage`)

| Key | Content |
|---|---|
| `orcaflex.catalog` | `{ "version": 1, "data": { "items": Item[], "models": Model[] } }`. `Item`: `id`, `name`, `pricingUnit` (`perSquareMeter` \| `perUnit`), `priceCents`, `revision`. `Model`: `id`, `name`, `items` (`{ itemId, quantity }[]`), optional `fixedPriceCents`, `revision`. |
| `orcaflex.catalog.backup` | The raw text of the last unreadable `orcaflex.catalog` value (one copy; a newer one replaces it). |
| `orcaflex.quotes` | `{ "version": 1, "data": { "quotes": Quote[] } }`. `Quote`: `id`, `number`, `createdAt` (ISO), `customer` (`name`, `phone` as 10–11 digits without +55, optional `email`), `lines`, `totalCents`, `revision`. Each line is a snapshot: `id`, `origin` (`{ kind: "model", modelId }` or `{ kind: "custom" }`), `name`, `items` (`itemId`, `name`, `pricingUnit`, `priceCents`, `quantity` copied when the line was added), optional `fixedPriceCents`, `quantity`, optional `widthCm`/`lengthCm`. |
| `orcaflex.quotes.backup` | The raw text of the last unreadable `orcaflex.quotes` value (one copy). |
| `orcaflex.draft` | `{ "version": 1, "data": Draft }`. `Draft`: `customer` (`name`, `phone`, `email`, as typed) and `lines` (the same snapshot fields, with `quantityText`, `widthText` and `lengthText` kept as typed, so a half-typed value survives a reload). |
| `orcaflex.draft.backup` | The raw text of the last unreadable `orcaflex.draft` value (one copy). |

Stored data is untrusted: `shared/catalog/parse.ts` checks every field (types, cents range, positive integer revisions and quantities, unique IDs, model items that exist) and drops unknown fields. Anything that fails is unreadable: it is backed up and the sample catalog restored, or, if the backup can't be written, left untouched with saving disabled. Quotes and the draft follow the same rules with their own parser (`shared/quotes/parse.ts`) and their own backup key; an unreadable quotes value empties the list, an unreadable draft starts an empty draft. Each key's status is shown separately, so a problem with one never touches the others.

**Personal data:** customer name, phone and email are stored **unencrypted** in this browser, both in the draft (as soon as they are typed) and in saved quotes. Anyone with access to the browser profile can read them. Phase 1 uses fictitious customer data only, until Firebase and login exist. Data leaves the browser only when the user presses "Salvar e enviar", which opens WhatsApp with the quote summary in the `wa.me` link (built with `encodeURIComponent`; the opened tab's `opener` is cleared).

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
- **Still open (not decided in step 5a):** a stored version newer than the app knows (`version > schema.version`) is treated as unreadable, as the spec says. This now applies to every versioned key: `orcaflex.catalog`, `orcaflex.quotes` and `orcaflex.draft`, all still at version 1 (5a introduced no version 2). When a format first changes to version 2, a tab still running the older app would back up the v2 data and restore the v1 sample, and with a single backup a second reset would overwrite that copy. Before introducing version 2, make a newer version disable saving instead of resetting.
- Several tabs: each quote save re-reads storage, so numbers are taken from the latest data and never repeat. The draft is one shared value: two tabs editing it at once overwrite each other (last write wins), and a tab does not replace the draft on its screen when another tab changes it.
- Another tab running `localStorage.clear()` sends a `storage` event with `key === null`, which the catalog and quote repositories ignore (step-4 review finding S2, left open): the open tab keeps showing the old catalog and saved quotes until it reloads or saves (a save re-reads storage).
- E2E runs on Chromium only; the phone project uses the iPhone 13 profile (390 px) on Chromium, so real Safari/WebKit is not covered.
- `robots.txt` blocks crawling and pages send `noindex`. A crawler blocked by `robots.txt` never fetches the page, so it never sees `noindex`, and the URL can still be listed from external links. When hosting is chosen, decide between allowing crawling with an `X-Robots-Tag: noindex` header, or keeping `Disallow: /` and accepting this limitation.

See `docs/business/spec.md` for the business rules and `docs/decisions/` for decisions.
