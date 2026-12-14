# Step 5a — briefs for the remaining steps

One brief per remaining step of `docs/plans/05a-quotes-plan.md`. Each one is meant to start a fresh chat: open the chat in `/home/tjordao/Documents/projects/OrcaFlex` and give it this README plus that step's file.

| Step | Brief | Depends on |
|---|---|---|
| 7 | [step-07-add-product.md](step-07-add-product.md) | 1–6 (done) |
| 8 | [step-08-save-send-clear.md](step-08-save-send-clear.md) | 7 |
| 9 | [step-09-storage-tabs-e2e.md](step-09-storage-tabs-e2e.md) | 8 |
| 10 | [step-10-responsive.md](step-10-responsive.md) | 7, 8 |
| 11 | [step-11-docs-checks.md](step-11-docs-checks.md) | 7–10 |

Run them in order, one chat per step: each step needs the previous step's code on the branch.

## State when these briefs were written (2026-12-14)

- Branch `feat/quote-screen` (from `feat/catalog-screen`), working tree clean, **nothing pushed**.
- Steps 1–6 committed: `710e1c4`, `72c3de6`, `25f6c8a`, `3f27209`, `4f5ba35`, `afdc52a`.
- Last full check run (at step 5, `4f5ba35`): lint, typecheck, `npm test`, build and E2E (87) all passed.
- At step 6 (`afdc52a`): lint, typecheck and `npm test` (330 tests) passed; **build and E2E were not run**.

## Rules for every step

**Workflow (TJ, from the `tj-ai` MCP server).** These steps are the *implementation* phase of an approved plan:

- Write the failing test first, see it fail, implement the minimum, refactor.
- Run the checks listed in the step and read the **exit codes** before committing. A typecheck failure was once committed by mistake.
- Commit **one commit per step** on `feat/quote-screen`. End the message with: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Never push and never merge without the user's approval.
- If the code must differ from the plan, add a row to a "Deviations found during implementation" table at the end of `docs/plans/05a-quotes-plan.md`. Copy the format of `docs/plans/04-catalog-plan.md`.
- Only report checks that were actually run.

**Project rules (`CLAUDE.md`):**

- UI text is in Brazilian Portuguese; code, identifiers and docs are in English.
- Report to the user every change to:
  - the data-access interface (`CatalogRepository`, `QuoteRepository`);
  - the `localStorage` data shape or version;
  - anything with a security or personal-data impact.
- Never render user-entered text as HTML (no `v-html` with user data).
- Customer name, phone and email are personal data. Tests and fixtures use **fictitious** values only (e.g. Maria Souza, `(11) 90000-0001`), and these values are **never logged**.
- `localStorage` is not encrypted, so phase 1 uses fictitious customer data only.
- Don't run `npm audit fix --force`: it downgrades Nuxt.
- Ask before large downloads.

**Checks:**

| Command | Notes |
|---|---|
| `npm run lint` | |
| `npm run typecheck` | `npx nuxt typecheck` |
| `npm test` | Vitest, two projects: `unit` (node) and `nuxt` (`mountSuspended`) |
| `npm run build` | |
| `npm run test:e2e` | Playwright. Builds the app and serves it on port 3100; phone (390 px), tablet (820 px) and desktop (1280 px) projects; about 25 s |

The machine runs Node 24.11.1 while the project asks for `^24.15.0`. The resulting EBADENGINE warnings are expected; updating Node is the user's job.

## Where things are

**Specs and docs:**

- `docs/features/05-quotes.md`: the approved spec. Part 5a is what these steps finish.
- `docs/plans/05a-quotes-plan.md`: the approved plan, steps 1–11.
- `docs/business/spec.md`, `docs/decisions/0002-phase-1-local-storage.md`, `docs/architecture/overview.md`.

**Approved layout:** https://claude.ai/artifact/ApSKtCt7QhWQWhZ496zPF7. It only renders in a browser; use the built-in browser and take screenshots. It has four screens: Simulação on desktop, Simulação on phone, Orçamentos salvos, and Cadastro de itens e modelos.

**Domain rules (`shared/quotes/`, pure TypeScript, done):**

| File | Contents |
|---|---|
| `types.ts` | `LineItemSnapshot`, `LineOrigin`, `LineProduct`, `QuoteLine`, `Customer`, `Quote`, `QuoteInput`, `DraftLine` (quantity, width and length kept as typed text), `Draft` (`{ customer: { name, phone, email }, lines }`) |
| `measures.ts` | `parseMeasure` (metres "1,20" → 120 cm, 0,01–10,00 m, at most 2 decimals), `formatMeters`, `areaLabel`, `parseQuantity` (1–999), `MEASURE_MESSAGES`, `QUANTITY_MESSAGES`, `MAX_QUANTITY` |
| `phone.ts` | `normalizePhone` (10–11 digits after removing spaces, dashes, brackets and a leading +55/55), `formatPhone`, `isValidEmail` |
| `pricing.ts` | `priceLine` (BigInt, rounds half up once per line; returns `null` until the measurements are known), `quoteTotal`, `needsMeasurements` |
| `snapshot.ts` | `lineFromModel(model, items)`, `lineFromCustom(name, entries, items)`, `newDraftLine(product, id)` (quantity "1", empty measurements) |
| `validation.ts` | `draftLineState(line)` → `{ errors, price, line? }`; `customerFromDraft`; `quoteFromDraft(draft)` → `{ ok, input, totalCents }` or `{ ok: false, errors: { customer, lines (by line id), quote? } }`; `quoteInputErrors` (untrusted input); `customProductErrors(name, entries, items)`; `isValidProduct`; `CUSTOMER_MESSAGES`, `QUOTE_MESSAGES` |
| `whatsapp.ts` | `whatsappText(quote)`, `whatsappLink(quote)` (`https://wa.me/55<digits>?text=…`), `formatDateBR` |
| `parse.ts` | `parseQuotes`, `parseDraft`, `emptyDraft` |

**Data access (`app/data/`):**

| File | Contents |
|---|---|
| `quote-repository.ts` | `QuoteRepository`, the **future API contract**: `load()`, `saveQuote(input, target?)`, `onExternalChange(cb)`. Failure reasons: `invalid` (field errors), `conflict`, `notFound`, `saveFailed`, `savingDisabled`, `dataReset` |
| `local-quote-repository.ts` | Keys `orcaflex.quotes` and `orcaflex.quotes.backup`. Re-reads before saving, validates the input, computes the total itself, numbers quotes as highest stored + 1 |
| `draft-store.ts` | `DraftStore` (local only): `load`, `save`, `clear`. Write results: `ok`, `reset`, `saveFailed`, `savingDisabled`. Keys `orcaflex.draft` and `orcaflex.draft.backup` |
| `storage-status.ts` | `DataSet` (`catalog`, `quotes`, `draft`) and `StorageStatus` |
| `failure-messages.ts` | `failureMessage(failure, 'item' \| 'model' \| 'quote')` |

Every stored value has the envelope `{ version: 1, data }`.

**App:**

- `app/plugins/storage.client.ts` provides `$catalogRepository`, `$quoteRepository` and `$draftStore`.
- Composables:
  - `useCatalog()`: `catalog`, `loadStatus`, `actions`;
  - `useQuotes()`: `quotes`, `loadStatus`, `saveQuote`, `refresh`;
  - `useDraft()`: `draft`, `ready`, `writeFailed`, `loadStatus`, `clear()`. It reads the stored draft once, then saves on every change;
  - `useStorageStatus()`: one status per data set.
- `app/layouts/default.vue` shows the catalog and quotes banners. The page shows the draft banner.
- `app/pages/orcamentos.vue`:
  - tabs Simulação and Orçamentos salvos (the second is still a placeholder until 5b);
  - intro text, draft banner, `writeFailed` warning;
  - `QuotesCustomerCard`, one `QuotesLineCard` per draft line, and `QuotesQuoteSummary`.
- `app/components/quotes/`:
  - `CustomerCard.vue`: `v-model:customer`, `dateLabel`, `errors`;
  - `LineCard.vue`: `line`, `showErrors`; emits `update:line` and `remove`;
  - `QuoteSummary.vue`: `rows`, `totalCents`, `error`, plus a default slot for buttons.

**Reuse from step 4:**

- `app/components/catalog/ModelForm.vue` has the searchable item picker: USelectMenu with `matchesSearch`, which ignores accents.
- Forms take `save`/`remove` function props and are tested directly; the `*Dialog` components only wrap them in `UModal`. Example: `ConfirmDelete` wraps `DeleteConfirmation`.
- `app/app.config.ts` sets controls to at least 44 px.
- `test/support/fake-storage.ts` provides `FakeStorage` (`values`, `failingKeys`, `failAllWrites`, `failReads`).
- `test/e2e/helpers/responsive.ts` provides `expectResponsive(page)`.

## Testing quirks learned so far

- Component tests run without the pt-BR locale, so Nuxt UI's own labels are in English there. Find the close button with `button[data-slot="close"]`.
- Use `vi.fn<Type>()` for typed mocks. Nuxt test files are type-checked.
- E2E:
  - While a modal is open, the page behind it is `aria-hidden`; check it with CSS locators.
  - Close a dialog before later checks.
  - Below 768 px, navigation links sit in the ☰ menu (button "Abrir menu").
  - The USelectMenu trigger has role `button`, not `combobox`.
  - To seed storage before the page loads, use `page.addInitScript` with a `sessionStorage` "seeded" flag, so a reload doesn't seed again. See `test/e2e/storage.spec.ts`.
  - Dialogs zoom in when they open; `expectResponsive` already waits for animations to finish.
- The sample catalog (`shared/catalog/sample.ts`):
  - models `model-padrao` (Janela Padrão), `model-versolik`, `model-stanley` (Roldanas × 4), …;
  - items `item-vidro-a` (R$ 180,00/m²), `item-vidro-b` (R$ 240,00/m²), `item-puxador` (R$ 18,00), ….
- Layout example used in tests:
  - Janela Padrão, 2 × 1,00 × 1,20 m = R$ 586,00;
  - Janela Versolik, 1 × 1,20 × 1,50 m = R$ 441,00;
  - total R$ 1.027,00.

## After step 11

Stop and ask the user before the final TJ validation. It must run in a **new** clean-context agent: the general-purpose subagent with the TJ validation skill, all five lenses, no Red Team (Red Team runs only when the PR is created). Don't fork and don't reuse an earlier validator. Relay its report to the user word for word.
