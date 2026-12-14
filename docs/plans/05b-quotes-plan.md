# Implementation plan — Step 5b: Orçamentos salvos

- Spec: `docs/features/05-quotes.md` (approved 2026-12-12), part **5b**
- Branch: `feat/quote-screen` (5a is on it, validated)
- Status: **approved** on 2026-12-14 (the user asked to implement it)
- Approved layout: screen "Orçamentos salvos" in https://claude.ai/artifact/ApSKtCt7QhWQWhZ496zPF7 (list, "Orçamento N" dialog, "Editar produto" view with Salvar produto / Cancelar)
- Validation risk: **medium** — no change to the data-access interface or the `localStorage` shape (`saveQuote(input, target)` already updates), but the screen edits stored **personal data** (customer name, phone, email) and money totals. Final TJ validation with all five lenses.

## Objective and scope

Replace the "Orçamentos salvos" placeholder with the list (newest first), the name/phone filter and the "Orçamento N" edit dialog, on phone, tablet and desktop.

## Assumptions and exclusions

- **No new dependencies, no interface change.** `QuoteRepository.saveQuote(input, { id, revision })` keeps id, number and `createdAt`, refuses a stale revision (`conflict`) and a missing quote (`notFound`). `useQuotes()` already refreshes the list when another tab saves.
- **The dialog edits a `Draft`** made from the quote (`draftFromQuote`): customer fields as text (phone shown formatted), quantity and measurements as text. Saving reuses `quoteFromDraft` and the 5a components (`LineCard`, the customer fields, `AddProductDialog`). Existing lines keep their snapshots; added lines are new snapshots of the current catalog.
- **Customer fields**: `CustomerCard` is split into `CustomerFields` (the three fields and their checks) and the card with the automatic date. The dialog uses `CustomerFields` and shows "Criado em 12/12/2026" in its header, as in the layout.
- **Products in the dialog** are rows (`2 × Janela Padrão`, area of the per-m² item, subtotal, trash). Tapping a row opens the "Editar produto" view (`LineCard` without its trash button) with **Salvar produto** / **Cancelar**; the change applies only on Salvar produto, and only when the line is valid. A product added while editing opens the same view when it needs measurements; Cancelar there drops it. So every line in the dialog is always valid.
- **At least one product:** the trash button of the last product is disabled, with a note saying why.
- **Newest first** = highest number first (numbers only grow).
- **Filter:** after removing spaces, dashes, brackets and a leading `+`, a text of only digits matches the phone digits (substring); anything else matches the name ignoring case and accents (`matchesSearch`). Empty text shows all.
- **Other tabs:** the list refreshes (already in `useQuotes`); an open dialog keeps its copy; saving it after another tab's change is refused with the conflict message, and the dialog stays open with what was typed.
- Excluded: deleting quotes, sending again by WhatsApp from the dialog, PDF.

## Steps

Each step: failing test first, minimum code, refactor, run the listed checks, commit.

### 1. Filter, order and quote → draft (`shared/quotes/`)

- **Files (new):** `shared/quotes/saved.ts` (`sortNewestFirst`, `filterQuotes`, `draftFromQuote`); `test/unit/quotes/saved.test.ts`.
- **Acceptance:** "maria" and "MÁRIA" find Maria Souza; "90000-0002", "(11) 9000" and "11 90000 0002" match phones; "Maria 1" is a name search; no match → empty list; `draftFromQuote` round-trips through `quoteFromDraft` to the same input.
- **Checks:** `npm test`, lint, typecheck.

### 2. Saved list and filter

- **Files:** new `app/components/quotes/SavedQuotes.vue` (filter box, table, empty and no-match messages, pencil emits `edit`); `app/pages/orcamentos.vue` (saved tab); `CustomerFields.vue` split out of `CustomerCard.vue`.
- **Tests:** component test `test/nuxt/quotes/saved-quotes.test.ts`; existing `customer-card.test.ts` still passes.
- **Checks:** all but E2E.

### 3. "Orçamento N" dialog

- **Files (new):** `app/components/quotes/EditQuoteDialog.vue` (dialog and product view), `app/components/quotes/QuoteEditor.vue` (body, testable without the modal), `app/components/quotes/LineCard.vue` (`removable` prop).
- **Behaviour:** Salvar alterações validates (customer messages, quote message), calls `saveQuote(input, { id, revision })`, closes and shows "Orçamento N atualizado." on success; on failure shows `failureMessage(…, 'quote')` and keeps the dialog. Cancelar discards.
- **Tests:** component tests `test/nuxt/quotes/quote-editor.test.ts` (shows the quote, edit a product, remove, last product kept, add, cancel product edit, invalid customer refused, total).
- **Checks:** all but E2E.

### 4. End-to-end and responsiveness

- **Files:** new `test/e2e/saved-quotes.spec.ts`; `test/e2e/responsive.spec.ts` (saved tab, dialog, product view).
- **Tests:** filter by name and phone, no-match message; edit quantity and customer, list shows the new total, number and creation date kept; stale edit refused (other tab saved first); second tab's list refreshes after a save; 44 px targets and no sideways scroll.
- **Checks:** all.

### 5. Documentation and validation

- Update `docs/architecture/overview.md` (components, no contract change), `docs/business/spec.md` roadmap status, deviations below.
- **Checks:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`.
- **Validation:** stop and ask before the independent TJ validation.

## Impacts

| Area | Impact |
|---|---|
| API contract | None: `QuoteRepository` unchanged; updates use the existing `target`. |
| Data | None: `orcaflex.quotes` stays version 1. Updates rewrite one quote and increase its revision. |
| Security | No `v-html`; names, phones and the filter text are rendered as text. |
| Privacy | The list shows customer names; the dialog edits name, phone and e-mail stored in this browser. Nothing new is sent anywhere or logged. Test data fictitious. |

## Deviations found during implementation

| Planned | Done | Why |
|---|---|---|
| One commit each for steps 2 and 3 | One commit (`7a59f24`) | The page wires the list and the dialog together; the list alone had nothing to open. |
| `SavedQuotes` component test written before the component | Written right after it, before the page used it | Ordering slip; the tests were run and pass. |
| Responsive checks in `test/e2e/responsive.spec.ts` | In `test/e2e/saved-quotes.spec.ts`, which seeds the saved quotes | The responsive spec has no saved quotes to show. |
| `draftFromQuote` copies the lines with `structuredClone` | Copies them through JSON; `QuoteEditor` does the same when a product is opened | The saved list holds quotes in reactive state, and `structuredClone` throws on Vue proxies (the dialog opened empty in the first E2E run). A component test now opens a reactive quote. |
| Quotes storage banner on the saved tab | Not added | The layout already shows the quotes banner on every page. |
| `LineCard` gets a `removable` prop | `hideRemove` | A Vue boolean prop that is left out reads as `false`; `removable` would have hidden the trash button on every Simulação card unless each one passed it. (Validation S1.) |

## Changes after the final validation (2026-12-14)

The TJ validation of 5b returned APROVADO COM RESSALVAS with suggestions S1–S5 and no blocking or important findings. All five were fixed:

| Suggestion | Change |
|---|---|
| S1 `hideRemove` not in the deviations | Row added above. |
| S2 editor failure paths untested | Component tests for `notFound`, `dataReset`, `saveFailed`, `savingDisabled` (message shown, dialog and typed values kept), `invalid` field errors from storage, and the total over the limit. The `lines`/`total` messages returned by storage were not shown in the dialog; now they are. |
| S3 "excluído em outra aba" for a quote | `quoteEditFailureMessage` in `app/data/failure-messages.ts`: `notFound` says the list was emptied or reset in another tab; `dataReset` no longer asks to try again (the same quote would not be found). Creating a quote keeps its messages. |
| S4 phone typed with +55 | `filterQuotes` also tries the digits without a leading 55 when typed after "+" or as a whole number (12–13 digits). |
| S5 saving without changes raised the revision | `isUnchanged` (key order ignored): "Salvar alterações" with no change writes nothing, closes the dialog and shows "Nenhuma alteração no orçamento N.". |

## Changes after the PR Red Team review (2026-12-14)

The Red Team review of PR #10 returned APROVADO COM RESSALVAS (S1–S3, no blocking or important findings). S1 fixed: icons were fetched at runtime from `api.iconify.design`, sending the user's IP and the app's origin to a third party. They are now bundled into the app (`icon` in `nuxt.config.ts`), with no remote fallback; `test/e2e/icons.spec.ts` checks that no request leaves the app's origin and that icons render. S2 (CSP and security headers) waits for the hosting decision; S3 (transitive build dependencies) waits for Nuxt/Nitro updates.
