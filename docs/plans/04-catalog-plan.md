# Implementation plan — Step 4: Catalog screen

- Spec: `docs/features/04-catalog.md` (approved 2026-12-12)
- Branch: `feat/catalog-screen`
- Status: **approved**; steps 1–11 implemented and validated (final TJ validation done; its review suggestions S1–S4 were closed on 2026-12-14 in `3bcba5d`)
- Validation risk: **high** — defines the data-access interface (future API contract) and the `localStorage` data format. Final TJ validation with all five lenses.

## Objective and scope

Deliver the Cadastros screen (items and models: list, create, edit, delete) on `localStorage`, plus the app frame (sidebar / phone menu) and an Orçamentos placeholder page, following the approved spec and layout.

## Assumptions and exclusions

- **No new dependencies.** Nuxt UI covers the components (`UTabs`, `UTable`, `UModal`, `UForm`, `UFormField`, `UInput`, `UInputNumber`, `USelectMenu`, `UButton`, `UBanner`, `UAlert`, `UNavigationMenu`, `USlideover`, `UToast`). Runtime validation of stored data uses hand-written type guards in `shared/` instead of adding a schema library.
- `/` redirects to `/orcamentos` (the app's main screen; placeholder until step 5).
- `localStorage` keys: `orcaflex.catalog` and its backup `orcaflex.catalog.backup`. The quotes key is created in step 5 (not needed now).
- IDs come from `crypto.randomUUID()`.
- The data-access code takes a storage object as a parameter (same methods as `localStorage`), so it can be unit-tested in Node with a fake that can also simulate "storage full".
- Excluded: quote screens and add-product dialog (step 5), Firebase, login, import/export, sorting, bulk actions.

## Steps

Each step: write the failing test first, implement the minimum, refactor, run the listed checks, commit. One commit per step.

### 1. Catalog domain rules (`shared/`)

- **Objective:** pure TypeScript types and rules, no Vue or Nuxt.
- **Files (new):** `shared/catalog/types.ts`, `shared/catalog/names.ts`, `shared/catalog/validation.ts`, `shared/catalog/rules.ts`, `shared/catalog/sample.ts`, `shared/money.ts`.
- **Contents:**
  - types: `Item` (`id`, `name`, `pricingUnit`, `priceCents`, `revision`), `Model` (`id`, `name`, `items: { itemId, quantity }[]`, `fixedPriceCents?`, `revision`), `Catalog`;
  - name normalisation (case, accents, surrounding spaces) and uniqueness check;
  - validation of item and model input with pt-BR messages;
  - rules: models using an item (for blocked delete), whether the pricing unit can change;
  - money: parse "180,00" / "1.027,50" to cents, format cents as `R$ 180,00`;
  - sample catalog (9 items, 4 models, Roldanas × 4 in both Stanley models).
- **Tests (new):** `test/unit/catalog/*.test.ts`, `test/unit/money.test.ts`.
- **Config:** add the `#shared` alias to the `unit` Vitest project (`vitest.config.ts`).
- **Checks:** `npm test`, `npm run lint`, `npm run typecheck`.
- **Acceptance:** all rules in the spec's Rules table covered by unit tests, including edge cases (blank names, "Vidro A" vs " vidro á ", negative/empty/non-numeric prices, quantity 0, duplicate item in a model, empty model).

### 2. Versioned storage with per-key backup

- **Objective:** a small storage helper that reads and writes one versioned key safely.
- **Files (new):** `app/data/versioned-store.ts`; tests `test/unit/data/versioned-store.test.ts`.
- **Behaviour:** read returns `empty`, `ok` (after converting older known versions) or `unreadable`; on `unreadable`, write the single backup for that key, then reset; if the backup can't be written, leave the original untouched and report `savingDisabled`; writes report `saveFailed` when `setItem` throws.
- **Checks:** `npm test`, lint, typecheck.
- **Acceptance:** tests for empty, valid, older version, corrupted JSON, unknown version, wrong shape, backup replaced, backup write failing, original never overwritten, write failure.

### 3. Catalog repository (data-access interface)

- **Objective:** the catalog part of the data-access interface and its `localStorage` implementation. **This is the future API contract.**
- **Files (new):** `app/data/catalog-repository.ts` (interface and result types), `app/data/local-catalog-repository.ts`; tests `test/unit/data/local-catalog-repository.test.ts`.
- **Interface (tentative):** `load()`, `saveItem(input, expectedRevision?)`, `deleteItem(id, expectedRevision)`, `saveModel(input, expectedRevision?)`, `deleteModel(id, expectedRevision)`, `onExternalChange(callback)`. Results are typed unions: `ok`, `duplicateName`, `invalid`, `inUse` (with model names), `unitLocked`, `conflict`, `notFound`, `saveFailed`, `savingDisabled`.
- **Behaviour:** seed the sample catalog on first use; every save re-reads the stored data, checks the revision, names and catalog rules against that data, changes only one record and increases its revision; `onExternalChange` listens to the browser `storage` event.
- **Checks:** `npm test`, lint, typecheck.
- **Acceptance:** every storage rule in the spec has a unit test, including a stale save refused after another "tab" changed or deleted the record, and blocked delete detected only through re-read data.

### 4. App frame and pages

- **Objective:** layout from the approved design: sidebar (desktop) and ☰ menu (phone) with Orçamentos and Cadastro de itens; "Sair" hidden.
- **Files:** `app/app.vue` (changed to `UApp` + `NuxtLayout` + `NuxtPage`), new `app/layouts/default.vue`, `app/pages/index.vue` (redirect), `app/pages/orcamentos.vue` (placeholder), `app/pages/cadastros.vue` (empty shell for now).
- **Tests:** update `test/nuxt/app.test.ts`; new E2E `test/e2e/navigation.spec.ts` (navigate between pages on phone, tablet, desktop); update `test/e2e/smoke.spec.ts`.
- **Checks:** `npm test`, `npm run test:e2e`, lint, typecheck, build.
- **Acceptance:** navigation works on all three sizes; no horizontal scroll; active link highlighted.

### 5. Catalog state and lists

- **Objective:** a client-only plugin that provides the repository, a `useCatalog` composable holding the loaded catalog and reacting to other tabs, and the Cadastros page with Itens (n) / Modelos (n) tabs, the items table and the model cards (read-only).
- **Files (new):** `app/plugins/catalog.client.ts`, `app/composables/useCatalog.ts`, `app/components/catalog/ItemsTable.vue`, `app/components/catalog/ModelCard.vue`; `app/pages/cadastros.vue` (changed).
- **Tests:** component tests in `test/nuxt/catalog/`; E2E `test/e2e/catalog.spec.ts` (sample catalog shown, counts, formatting `R$ 180,00 / m²`, Roldanas × 4).
- **Checks:** all.
- **Acceptance:** sample catalog visible on first load; table scrolls inside its box on phone.

### 6. Item dialog (create and edit)

- **Objective:** "Novo item" / edit dialog with validation and all save results shown to the user.
- **Files (new):** `app/components/catalog/ItemDialog.vue`.
- **Tests:** component tests (required name, duplicate name, invalid price, unit locked message, conflict message, save failed keeps typed values); E2E (create, edit, duplicate name, reload keeps changes).
- **Checks:** all.
- **Acceptance:** messages in pt-BR as in the spec; typed values kept on any failure.

### 7. Model dialog (create and edit)

- **Objective:** "Novo modelo" / edit dialog with searchable item picker, per-unit quantities, optional fixed price.
- **Files (new):** `app/components/catalog/ModelDialog.vue`.
- **Tests:** component tests (at least one item, no duplicates, quantity ≥ 1, fixed price optional/valid, per-m² items have no quantity field, conflict); E2E (create and edit a model).
- **Checks:** all.
- **Acceptance:** model cards update after save; picker filters by name ignoring accents.

### 8. Delete with confirmation

- **Objective:** confirmation dialog for every delete; blocked delete message naming the models.
- **Files (new):** `app/components/catalog/ConfirmDelete.vue`; changes in the list components.
- **Tests:** component (confirm/cancel, blocked message); E2E (delete an unused item, delete a model, try to delete Vidro A and see the models listed).
- **Checks:** all.
- **Acceptance:** nothing is deleted without confirmation; blocked deletes change nothing.

### 9. Storage feedback and multiple tabs

- **Objective:** user-visible storage behaviour: unreadable-data warning, permanent "saving disabled" banner (save buttons disabled), save-failed error, lists refreshing when another tab saves without touching open dialogs.
- **Files:** `app/layouts/default.vue`, `app/composables/useCatalog.ts`, dialogs (changes); possibly `app/components/StorageBanner.vue` (tentative).
- **Tests:** component tests for the banner and warning; E2E with two pages in one browser context (save in one, list refreshes in the other, stale save refused) and with corrupted data injected before load (warning shown, backup kept, catalog reset).
- **Checks:** all.
- **Acceptance:** every storage rule in the spec is visible to the user as specified.

### 10. Responsiveness pass

- **Objective:** meet the responsiveness rules on every screen and dialog.
- **Files:** components above (size/spacing changes); E2E helper `test/e2e/helpers/responsive.ts` (no horizontal scroll, touch targets ≥ 44 px).
- **Tests:** run the helper on Orçamentos, Cadastros (both tabs) and every dialog, on phone, tablet and desktop.
- **Risk:** Nuxt UI's default button and input sizes are below 44 px; larger sizes or a small CSS rule may be needed.
- **Acceptance:** helper passes everywhere on all three sizes.

### 11. Documentation and final validation

- **Objective:** update `docs/architecture/overview.md` (actual folders, data-access interface, storage keys and format), the spec's roadmap status, and record the contract in the communication block.
- **Checks:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`.
- **Validation:** independent TJ validation in a new clean-context agent, all five lenses; relay its report unchanged; fix findings and revalidate with a new agent.
- **Acceptance:** validation verdict APPROVED or APPROVED WITH RESERVATIONS with no blocking/important findings left open.

## Impacts

| Area | Impact |
|---|---|
| API contract | No server API. The **catalog repository interface** (step 3) is the future API contract: operations and result types must be reported on any change. |
| Data | New `localStorage` key `orcaflex.catalog` (versioned: `{ version: 1, data: { items, models } }`) and `orcaflex.catalog.backup`. New `revision` field on items and models. No existing data to migrate. |
| Configuration | `vitest.config.ts`: `#shared` and `~` aliases for the unit project. `app/app.config.ts`: 44 px minimum for controls. `nuxt.config.ts`: `/` redirects to `/orcamentos`, light theme only, DevTools off. `playwright.config.ts`: E2E against a production build on port 3100. No environment variables. |
| Security | No `v-html`; all user text rendered as text. Stored data validated at runtime before use (untrusted input). |
| Privacy | The catalog holds no personal data. |
| Compatibility | Node requirement unchanged (`^22.22.3 \|\| ^24.15.0 \|\| >=26.0.0`); the developer's Node update is still pending. |

## Acceptance criteria (step 4)

- All behaviour in `docs/features/04-catalog.md` works on phone, tablet and desktop.
- Lint, typecheck, unit/component tests, build and E2E pass.
- Independent TJ validation passed as above.
- 11 small commits on `feat/catalog-screen`; nothing pushed without approval.

## Deviations found during implementation

| Planned | Done | Why |
|---|---|---|
| Stored format `{ version: 1, items, models }` | `{ version: 1, data: { items, models } }` | One envelope (`version`, `data`) shared by every versioned key, so `versioned-store.ts` handles quotes the same way in step 5. |
| No new dependencies | Dev dependency `@iconify-json/lucide` | Icons are bundled locally instead of fetched from the Iconify API at runtime. |
| Plain `UTabs`/`URadioGroup` sizes | `app/app.config.ts` raises control sizes; pricing unit uses native radio inputs in labels | Nuxt UI's largest size is 40 px; native radios give 44 px labels and simple tests. |
| E2E against `npm run dev` | E2E against a production build on port 3100 | The dev server's first-load compile exceeded test timeouts, and a build tests what ships. |
| `app/pages/index.vue` redirects `/` | `routeRules` in `nuxt.config.ts` redirects `/` to `/orcamentos` (302) | Switched while investigating a blank page in E2E (the cause turned out to be dev-server compile time, see the E2E row); kept because one route rule is simpler than an empty page. When static hosting is chosen, check the host applies this redirect. |
| Result reasons as planned | Added `dataReset` to the repository results | Final review: a save that finds the stored data unreadable now backs it up, restores the sample and refuses the change, instead of applying it to the sample or reporting "deleted in another tab". |
| `ItemDialog`/`ModelDialog` hold the form | Forms split into `ItemForm`, `ModelForm`, `DeleteConfirmation` (tested directly); dialogs only wrap them | Modals render outside the component, which made component tests fragile. |

