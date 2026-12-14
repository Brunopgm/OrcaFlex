# Implementation plan — Step 5a: Simulação, saving and WhatsApp

- Spec: `docs/features/05-quotes.md` (approved 2026-12-12), part **5a**
- Branch: `feat/quote-screen` (from `feat/catalog-screen`)
- Status: **approved** on 2026-12-12
- Validation risk: **high** — new data-access interface (`QuoteRepository`, future API contract), two new `localStorage` keys holding **personal data** (customer name, phone, email), money calculations, and a link to a third party (WhatsApp). Final TJ validation with all five lenses.

## Objective and scope

Deliver the Orçamentos page with its two inner tabs, the full **Simulação** tab (customer, product lines, add-product dialog, summary, Salvar orçamento, Salvar e enviar, Limpar), pricing, saving quotes with sequential numbers, and the stored draft, on `localStorage`, on phone, tablet and desktop.

## Assumptions and exclusions

- **No new dependencies.** Nuxt UI components and the step-4 helpers cover the screens.
- **Reuse from step 4:** `versioned-store.ts` (versioned keys, per-key backup), the repository pattern and result unions, `failure-messages.ts`, `storage-status.ts`, `matchesSearch` (accent-insensitive search), `formatBRL`/`parseBRL`, `app.config.ts` (44 px controls), the responsive E2E helper.
- `QuoteRepository` gets create **and** update now (update is needed by 5b; it is cheap to build and test at the data level). The 5a screens only create.
- The repository computes `totalCents` and validates everything itself; it never trusts totals or prices computed by the screen.
- The clock and ID generator are injected (`now()`, `newId()`), so tests control dates and numbers.
- Dates: `createdAt` stored as ISO 8601; shown as `12/12/2026` (pt-BR).
- The draft stores what is on screen as text (customer fields, quantity, width and length as typed), so a reload restores exactly what was there, including invalid half-typed values.
- Excluded (5b): Orçamentos salvos list, filter, edit dialog. Also excluded: the step-4 review suggestions S1–S4, deleting quotes, PDF, email sending, discounts or taxes.

## Steps

Each step: write the failing test first, implement the minimum, refactor, run the listed checks, commit. One commit per step.

### 1. Quote domain: parsing, phone and pricing (`shared/quotes/`)

- **Objective:** pure TypeScript rules, no Vue or Nuxt.
- **Files (new):** `shared/quotes/types.ts`, `shared/quotes/measures.ts`, `shared/quotes/phone.ts`, `shared/quotes/pricing.ts`.
- **Contents:**
  - types: `LineItemSnapshot` (`itemId`, `name`, `pricingUnit`, `priceCents`, `quantity`), `QuoteLine` (`id`, `origin: { kind: 'model', modelId } | { kind: 'custom' }`, `name`, `items`, `fixedPriceCents?`, `quantity`, `widthCm?`, `lengthCm?`), `Customer`, `Quote`;
  - measures: parse metres with decimal comma ("1,20" → 120 cm; at most 2 decimals; 0,01–10,00 m), format cm as "1,20"; quantity parse (whole 1–999); area in m² with 2 decimals for display;
  - phone: normalise (remove spaces, dashes, brackets, leading `+55`/`55` when it leaves 10–11 digits), validate 10 or 11 digits, format `(11) 90000-0001` / `(11) 3000-0001`; simple email check;
  - pricing with BigInt: unit value, subtotal half up once per line, total, `needsMeasurements(line)`, cap at `MAX_CENTS` per subtotal and total.
- **Tests (new):** `test/unit/quotes/{measures,phone,pricing}.test.ts`.
- **Checks:** `npm test`, lint, typecheck.
- **Acceptance:** layout example reproduced (Janela Padrão 1,00 × 1,20 m × 2 = R$ 586,00; Janela Versolik 1,20 × 1,50 m = R$ 441,00; total R$ 1.027,00); half-up at .5 cent; fixed price ignores measurements; largest inputs (R$ 1.000.000,00 × 100 m² × 999) computed exactly and flagged over the cap; refused inputs: empty, negative, text, "1,234", "0", "10,01", "1.000" (dot), quantity 0, 1000, "1,5".

### 2. Line snapshots, quote validation and WhatsApp text

- **Objective:** build lines from the catalog and check a whole quote before saving.
- **Files (new):** `shared/quotes/snapshot.ts`, `shared/quotes/validation.ts`, `shared/quotes/whatsapp.ts`.
- **Contents:**
  - `lineFromModel(model, catalog)`, `lineFromCustom(name, entries, catalog)`: copy names, units, prices, per-unit quantities and the fixed price; new lines have quantity 1, no measurements;
  - quote input validation with pt-BR messages: customer (name required and ≤ 80 characters, phone rule, optional email), at least one line, each line's quantity and measurements (only when needed), caps;
  - custom product validation (name required, ≤ 80 characters, at least one item, each once, per-unit quantity ≥ 1);
  - WhatsApp: message text exactly as in the spec and `https://wa.me/55<digits>?text=<encoded>`.
- **Tests (new):** `test/unit/quotes/{snapshot,validation,whatsapp}.test.ts`.
- **Checks:** `npm test`, lint, typecheck.
- **Acceptance:** a snapshot does not change when the catalog object is edited or the item/model deleted afterwards; message text and link match the spec example (accents and line breaks encoded).

### 3. Quote and draft storage (data-access interface)

- **Objective:** the quote part of the data-access interface (**future API contract**) and the local draft store.
- **Files (new):** `shared/quotes/parse.ts` (runtime check of stored quotes and draft), `app/data/quote-repository.ts` (interface and results), `app/data/local-quote-repository.ts`, `app/data/draft-store.ts` (interface + `localStorage` implementation); tests `test/unit/data/local-quote-repository.test.ts`, `test/unit/data/draft-store.test.ts`, `test/unit/quotes/parse.test.ts`.
- **Interface (tentative):**
  - `QuoteRepository`: `load()` → `{ status, quotes }`; `saveQuote(input, target?)` → saved `Quote` (with `number`, `createdAt`, `totalCents`, `revision`); `onExternalChange(callback)`. Failures: `invalid` (field errors), `conflict`, `notFound`, `saveFailed`, `savingDisabled`, `dataReset`.
  - `DraftStore`: `load()` → `{ status, draft }`; `save(draft)` → `ok | saveFailed | savingDisabled`; `clear()`.
- **Keys:** `orcaflex.quotes` / `orcaflex.quotes.backup` (`{ version: 1, data: { quotes } }`), `orcaflex.draft` / `orcaflex.draft.backup` (`{ version: 1, data: draft }`).
- **Behaviour:** first use → empty list / empty draft; each save re-reads, validates, recomputes the total, assigns `number` = highest stored + 1, sets `createdAt` on create, increases the revision, writes only that quote; unreadable data → backup and reset only that key; backup can't be written → saving disabled for that key; `onExternalChange` filters on its own key.
- **Checks:** `npm test`, lint, typecheck.
- **Acceptance:** tests for numbering from the latest data (another "tab" saved in between), a total sent by the screen being ignored, stale update refused, unreadable quotes leaving the catalog and draft keys untouched, backup write failing, failed write, draft round-trip including half-typed text.

### 4. Storage plumbing and status per data set

- **Objective:** provide the new stores to the app and show storage problems per data set.
- **Files:** `app/plugins/catalog.client.ts` → renamed `app/plugins/storage.client.ts` (provides catalog, quotes and draft stores; same blocked-storage fallback); new `app/composables/useQuotes.ts`; `app/components/StorageBanner.vue` and `app/layouts/default.vue` (one warning/banner per data set: "catálogo", "orçamentos salvos", "orçamento em andamento"); `app/data/failure-messages.ts` (quote wording).
- **Tests:** update `test/nuxt/storage-banner.test.ts`; unit tests for the new messages.
- **Checks:** `npm test`, lint, typecheck, `npm run test:e2e` (catalog storage E2E must still pass).
- **Acceptance:** a broken quotes key shows its own warning and leaves the catalog screen working.

### 5. Orçamentos page, customer card and draft state

- **Objective:** replace the placeholder with the page, the Simulação / Orçamentos salvos tabs (saved tab = placeholder until 5b), and the customer card bound to the stored draft.
- **Files:** `app/pages/orcamentos.vue`; new `app/composables/useDraft.ts` (loads the draft once, saves on each change, exposes a "can't keep the draft" warning), `app/components/quotes/CustomerCard.vue`.
- **Tests:** component test for the customer card (messages shown after a save attempt or when leaving a field); E2E `test/e2e/quotes.spec.ts` (fill customer, reload, values restored; date shows today).
- **Checks:** all.
- **Acceptance:** navigating to Cadastros and back keeps the draft; a reload restores it; another tab's screen is not changed.

### 6. Product line cards and summary

- **Objective:** one card per line with items and snapshot prices, quantity − / + and typed value, width and length when needed, área calculada, preço por unidade, subtotal, delete; and the Resumo with rows and total.
- **Files (new):** `app/components/quotes/LineCard.vue`, `app/components/quotes/QuoteSummary.vue`.
- **Tests:** component tests (recalculation on quantity and measurement changes, "—" for invalid lines, total note, cap message, delete); E2E with lines seeded in the stored draft.
- **Checks:** all.
- **Acceptance:** layout example totals shown exactly; − disabled at 1, + disabled at 999.

### 7. Adicionar produto dialog

- **Objective:** the two-step dialog: Modelo fechado (list with Adicionar) and Personalizado (name, searchable items, per-unit quantities, preview, Adicionar ao orçamento).
- **Files (new):** `app/components/quotes/AddProductDialog.vue`, `app/components/quotes/ModelPicker.vue`, `app/components/quotes/CustomProductForm.vue`.
- **Tests:** component tests for both paths and custom-product validation; E2E: add Janela Padrão twice, add a custom product with Vidro B and Puxador × 2, fill measurements, totals match.
- **Checks:** all.
- **Acceptance:** a catalog price change after adding a line does not change that line (E2E).

### 8. Salvar orçamento, Salvar e enviar, Limpar

- **Objective:** saving with all checks, the success message and clearing, WhatsApp, and Limpar with confirmation.
- **Files:** `app/components/quotes/QuoteSummary.vue` (buttons), `app/pages/orcamentos.vue`; new `app/components/quotes/ConfirmClear.vue`.
- **Behaviour:** invalid quote → messages on the fields, nothing saved; success → toast "Orçamento N salvo.", draft cleared; Salvar e enviar → save, then `window.open(link, '_blank', 'noopener')`; if it returns `null` (blocked), show an alert with a link "Abrir WhatsApp"; storage failures show their message and keep the screen.
- **Tests:** component tests (save refused messages, Limpar confirm only with data); E2E: save → "Orçamento 1 salvo." then a second save → 2; Salvar e enviar opens a popup whose URL starts with `https://wa.me/5511900000001?text=` (Playwright `popup` event, no network needed); Limpar confirmation; failed save keeps the screen.
- **Checks:** all.
- **Risk:** popup blocking after the async save. Chromium keeps the user activation for a few seconds, so `window.open` after a local save normally works; the fallback link covers browsers that block it.

### 9. Storage feedback and multiple tabs

- **Objective:** make every storage rule for the quotes and draft keys visible.
- **Tests:** E2E: corrupted quotes key → warning, backup kept, list reset, catalog untouched; quotes backup can't be written → banner and save buttons disabled; draft write failing → non-blocking warning, screen still works; two tabs: a quote saved in tab A gets number 1 and tab B's next save gets 2 (number from latest data); tab B's draft on screen is not replaced when tab A edits the draft.
- **Checks:** all.
- **Acceptance:** every storage rule in the spec for 5a is visible as specified.

### 10. Responsiveness pass

- **Objective:** the responsive helper passes on the Simulação tab (empty and with lines), the add-product dialog (both paths, item picker open), Limpar confirmation and the storage banners, on phone, tablet and desktop.
- **Files:** components above (sizes, stacking of the line card on phones as in the "Simulação (celular)" layout); `test/e2e/responsive.spec.ts`.
- **Checks:** all.
- **Acceptance:** no sideways scroll, every control ≥ 44 × 44 px, nothing outside the viewport.

### 11. Documentation and final validation

- **Objective:** update `docs/architecture/overview.md` (folders, `QuoteRepository`, `DraftStore`, keys and formats, personal data in `localStorage`), the roadmap status in `docs/business/spec.md`, and any plan deviations.
- **Checks:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`.
- **Validation:** stop and ask before the independent TJ validation; it runs in a new clean-context agent with all five lenses and its report is relayed unchanged.

## Impacts

| Area | Impact |
|---|---|
| API contract | New `QuoteRepository` (future API contract): operations and results reported above; any change must be reported. `DraftStore` is local only, not part of the future server API. Catalog interface unchanged. |
| Data | New keys `orcaflex.quotes` and `orcaflex.draft`, each with a backup key, version 1, formats above. No existing data to migrate. |
| Configuration | Client plugin renamed to `storage.client.ts`. No environment variables. |
| Security | No `v-html`; customer and product text rendered as text. Stored data validated at runtime before use. The WhatsApp URL is built with `encodeURIComponent` and opened with `noopener`. |
| Privacy | Customer name, phone and email are stored unencrypted in this browser (draft and saved quotes): fictitious data only, never logged, test fixtures fictitious. "Salvar e enviar" sends the summary to WhatsApp only on the user's action. |
| Compatibility | Node requirement unchanged; the developer's Node update is still pending. |

## Acceptance criteria (step 5a)

- All 5a behaviour in `docs/features/05-quotes.md` works on phone, tablet and desktop.
- Lint, typecheck, unit/component tests, build and E2E pass.
- Independent TJ validation: APROVADO or APROVADO COM RESSALVAS with no blocking or important findings left open.
- One small commit per step on `feat/quote-screen`; nothing pushed without approval.

## Deviations found during implementation

| Planned | Done | Why |
|---|---|---|
| `DraftStore.save` → `ok \| saveFailed \| savingDisabled` | Also `reset`, and `clear()` returns the same result type | The stored draft is backed up before an unreadable value is replaced; the page shows the draft warning. |
| Repository test "nothing written on invalid input" | Checks that no quote was added | Reading empty storage writes the empty list on first use. |
| One status per screen | Storage status per data set (`useStorageStatus`), with banner wording per data set | Each key has its own backup and status. |
| `test/unit/quotes/fixtures.ts` and `test/nuxt/quotes/fixtures.ts` | Shared fixtures added | Tests reuse the layout example lines. |
| Step 11: overview described `invalid` as "customer, lines by line id, quote" errors | Corrected to the real `QuoteErrors` type (one message each for `name`, `phone`, `email`, `lines`, `total`) | Final TJ validation finding I1: the contract docs must match the code. The type is unchanged; per-line messages come from the screen's draft check. |
| Step 6: E2E for the line card and the summary note | Added in step 7 (`c8e94b7`), with the total over-limit text moved to `QUOTE_MESSAGES` | Step 6 was committed after lint, typecheck and unit/component tests only; its E2E cases needed the add-product dialog to put lines on screen. |
| Step 8: `window.open(link, '_blank', 'noopener')` | `window.open(link, '_blank')`, then `opened.opener = null` | With the `noopener` feature, `window.open` always returns `null`, so a blocked popup could not be told apart from an opened one and the "Abrir WhatsApp" fallback would always show. Clearing `opener` keeps the new tab from reaching this page. |
| Step 8: save flow "in a composable or a testable component" | `app/composables/useQuoteSaving.ts` takes its dependencies (`saveQuote`, `clear`, `notify`, `openWindow`); buttons in `QuoteActions.vue`; `ConfirmClear` wraps `ClearConfirmation` | The flow is tested without mounting the page. Messages are computed live from the draft once a save was attempted, so they disappear as fields are fixed. WhatsApp opens before the draft is cleared, to use the click's user activation as early as possible. |
| Step 10: summary buttons "in a row from `sm`/`md`" | `QuoteActions.vue` stacks them (`flex-col-reverse`: Salvar orçamento, Salvar e enviar, Limpar, as in the approved phone layout) and puts them in a row only when the summary is at least 32rem wide (container query `@lg:flex-row`) | At 820 px the sidebar leaves the summary about 460 px wide: with `sm:flex-row` the three buttons wrapped, leaving Salvar orçamento alone on a second line. The line cards keep two columns from `lg` (not `md`): at 820 px a second column would leave the product details about 120 px. |

## Changes after the final validation (2026-12-14)

The TJ validation of 5a returned APROVADO COM RESSALVAS; I1 was fixed in `a1763c9`. The user then asked to remove the sample/fictitious data and close every open item:

| Change | Commit |
|---|---|
| No sample catalog: first use and unreadable data give an empty catalog; the sample is the test fixture `test/support/sample-catalog.ts`, saved by the E2E fixture `test/e2e/helpers/test.ts`. Demo notes removed. | `3f4e128` |
| A stored version newer than the app: data left untouched, no backup, saving off, new `ReadStatus` `newerVersion` with a reload banner (catalog, quotes, draft). | `b6649e8` |
| Step-4 review S1–S4: `onExternalChange(callback(change))` with `updated`/`reset`/`cleared`; reset in another tab shows the warning here; `localStorage.clear()` refreshes the lists; stored-catalog parser applies the save rules; delete check re-reads the catalog. | `3bcba5d` |
| 5a review S1–S5: customer messages when a field is left; E2E for R$ 1.027,00; warning when the draft can't be cleared after a save (`useDraft.clear()` returns a boolean); `+` on an invalid quantity gives 1; demo note gone. | `cefe63e` |
| Docs: "fictitious data only" dropped for app use (beta, real data accepted); tests and fixtures stay fictitious. | this commit |
