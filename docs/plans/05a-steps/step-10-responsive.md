# Step 10 — Phone, tablet and desktop pass

Read [README.md](README.md) first for the shared rules, file map and testing quirks. This is step 10 of `docs/plans/05a-quotes-plan.md`. Steps 7–9 must already be committed.

## Goal

Every new 5a screen works on phone (390 px), tablet (820 px) and desktop (1280 px):

- the page never scrolls sideways;
- every control is at least 44 × 44 px;
- no control sticks out of the viewport.

This is the business rule in `docs/business/spec.md` (touch targets).

## How to check

`expectResponsive(page)` in `test/e2e/helpers/responsive.ts` checks all three at once:

- it waits for animations to finish;
- a control inside a `<label>` counts the label's size;
- only controls inside a `table` may stick out.

Copy the existing cases in `test/e2e/responsive.spec.ts`. They run in all three Playwright projects.

## Screens to add to `test/e2e/responsive.spec.ts`

1. Simulação, empty (customer card, summary, buttons).
2. Simulação with lines, seeded through the stored draft:
   - a model line with measurements;
   - a line without per-m² items;
   - a custom line;
   - one invalid line, so error messages are shown.
3. Adicionar produto dialog:
   - first screen;
   - Modelo fechado list;
   - Personalizado form with the item picker open and an item added.
4. Limpar confirmation.
5. Storage banners for quotes and draft, both the reset and the saving-disabled states.
6. The "Abrir WhatsApp" fallback alert, if it is easy to reach (stub `window.open` to return `null`).

## Layout guidance

Approved layout: https://claude.ai/artifact/ApSKtCt7QhWQWhZ496zPF7, screen "Simulação (celular)". View it in the built-in browser.

**Line card on phones:**
- One column: name and delete button, then the items, then quantity, measurements, area, unit price and subtotal, stacked.
- From `lg` (1024 px) it is two columns (`lg:grid-cols-[1fr_minmax(0,22rem)]`). Check that the tablet width (820 px) looks right and decide whether `md` reads better.
- Quantity row: − / input / + must all stay at 44 px and fit at 390 px.

**Summary:**
- The buttons stack full width on phones and sit in a row from `sm`/`md`, like the form buttons in step 4 (`flex-col-reverse gap-2 sm:flex-row`).

**Long names** (80 characters, no spaces) must wrap (`break-words`) and never widen the page. Add one such custom product in a responsive test.

**Text sizes:** `size="xl"` on inputs and buttons, as elsewhere.

## Checks and commit

- Run all five checks: lint, typecheck, `npm test`, build, E2E.
- Commit, for example: "Make the Simulação screens fit phone, tablet and desktop".
- Optionally take phone and desktop screenshots in the built-in browser (`npm run dev` on port 3000, configuration "orcaflex-dev") to compare with the layout. Stop the dev server afterwards.

## Report to the user

- What changed visually.
- Any departure from the layout, recorded in the plan's deviations table.
