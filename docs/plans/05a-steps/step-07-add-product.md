# Step 7 — "Adicionar produto" dialog

Read [README.md](README.md) first for the shared rules, file map and testing quirks. This is step 7 of `docs/plans/05a-quotes-plan.md`.

## Goal

Let the user add products to the quote being built. Today the page shows line cards, but nothing can create a line.

## Carry-over from step 6 (do first)

- **Re-run the build and E2E** after the step-6 commit `afdc52a`, which never had them run.
- **Add the step-6 E2E the plan asked for.** Seed the stored draft (`orcaflex.draft`, `{ version: 1, data: Draft }`) with a Janela Padrão line, then check:
  - typing quantity 2 and 1,00 × 1,20 m shows subtotal R$ 586,00;
  - "−" is disabled at 1 and "+" at 999;
  - an invalid line shows "—";
  - the summary note appears.
- **Fix a hard-coded message.** In `app/pages/orcamentos.vue`, the summary's over-limit text is a literal string. Use `QUOTE_MESSAGES.totalOverLimit` instead.

These can go in this step's commit, or in a small commit of their own before it.

## What to build (spec `docs/features/05-quotes.md`, layout "Adicionar produto")

**A dashed "+ Adicionar produto" button**, under the line cards, opens the dialog.

**Dialog, first screen:** title "Adicionar produto", question "Como você quer adicionar?", two option cards and a Cancelar button.
- **"Modelo fechado" card:** goes to the model list.
- **"Personalizado" card:** goes to the custom product form.

**Modelo fechado (`ModelPicker.vue`):**
- Lists the catalog models, each with a short summary of its items (reuse `modelItemLabels` from `shared/catalog/format.ts`) and an **Adicionar** button.
- The models come from `useCatalog().catalog`.
- **Adicionar** adds `newDraftLine(lineFromModel(model, catalog.items), newId)` to `draft.lines` and closes the dialog.
- The same model can be added more than once; each time is a new line.
- A **Voltar** button returns to the first screen.

**Personalizado (`CustomProductForm.vue`):**
- **Nome do produto**, with placeholder "Ex.: Janela sob medida".
- **Itens do produto:** reads "Nenhum item adicionado ainda." while the list is empty.
- **"+ Adicionar item"** (dashed) opens the item picker:
  - "Selecione um item", searchable ("Filtrar por nome", accent-insensitive with `matchesSearch`), showing each item's price;
  - **Confirmar item** / **Cancelar item**.
  - Reuse the picker pattern from `app/components/catalog/ModelForm.vue`.
- Per-unit items get a quantity field (whole number, 1–999). Per-m² items always count once.
- **"Preço por unidade"** preview: R$ 0,00 when there are no items. When there are per-m² items it can't show a full price yet (the measurements are entered later on the card): show the sum of the per-unit items and say that per-m² items are added once the measurements are filled in, or pick a clearer wording and record it as a deviation.
- **Adicionar ao orçamento:**
  - validates with `customProductErrors(name, entries, catalog.items)`;
  - if valid, adds `newDraftLine(lineFromCustom(name, entries, catalog.items), newId)` and closes the dialog.
- **Voltar** returns to the first screen.

**Behaviour:**
- New line IDs come from `crypto.randomUUID()`. Tests may inject the ID instead.
- Measurements are typed on the line card, not in the dialog. This is an approved spec amendment that overrides the layout, which showed per-item measurements in the dialog.
- A line is a **snapshot**: later catalog changes never alter it.
- An empty catalog shows a helpful empty state that points to Cadastros.

**Structure (repeat the step-4 pattern):**
- `AddProductDialog.vue` is a thin `UModal` wrapper that holds the current screen.
- `ModelPicker.vue` and `CustomProductForm.vue` are plain components, tested directly. They emit `add: [product: LineProduct]` and `back`.
- The page or the dialog turns the product into a draft line.

## Tests (write first)

**Component tests** (`test/nuxt/quotes/`):
- `ModelPicker` lists the models and emits the right product on Adicionar.
- `CustomProductForm`:
  - shows errors for an empty name, no items, and a quantity of 0 or 1000;
  - a per-m² item has no quantity field;
  - the picker hides items that were already added;
  - the price preview is correct;
  - emits the product.

**E2E** (`test/e2e/quotes.spec.ts`):
1. Add Janela Padrão twice: two cards appear.
2. Add a custom product with Vidro B and Puxador × 2, then fill in the measurements on each card. The totals must match a hand calculation:
   - Vidro B is R$ 240,00/m²; Puxador is R$ 18,00.
   - Example: 1,00 × 1,00 m gives 240,00 + 36,00 = R$ 276,00 per unit.
3. **Price snapshot (acceptance):**
   - Add Janela Padrão and note its subtotal.
   - Go to Cadastros and change Vidro A's price.
   - Come back. The existing line's price is unchanged, and a newly added Janela Padrão line uses the new price.

## Checks and commit

- Run all five checks: lint, typecheck, `npm test`, build, E2E.
- Commit, for example: "Add the Adicionar produto dialog (model or custom product)".

## Report to the user

- No change to the data-access interface or the stored format is expected. If the draft shape had to change, say so explicitly.
- Any plan deviations, recorded in the plan's deviations table.
