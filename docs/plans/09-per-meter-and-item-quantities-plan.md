# Implementation plan — Step 9: Per-meter pricing, item measures and item quantities

- Spec: `docs/features/09-per-meter-and-item-quantities.md` (approved 2026-12-16)
- Branch: `feat/per-meter-and-item-quantities` (from `dev` at `04abc2b`)
- Validation risk: **high** — pricing rules, stored quote shape (read-time upgrade), API payloads, draft schema and most quote screens.

## Steps

Each step: tests first (TDD), then code; `npm run lint`, `npm run typecheck`, `npm test` after each.

1. **Catalog rules** — `shared/catalog/types.ts` (`perMeter`), `format.ts` (label, suffix), `validation.ts` (model item quantity 1–999 for every unit). Tests: `test/unit/catalog/*`.
2. **Quote types and pricing** — `shared/quotes/types.ts` (per-item `widthCm`/`lengthCm`, no line measures), `pricing.ts` (item cost by unit × pieces; `needsMeasurements` per item), `measures.ts` (metre labels). Tests: `test/unit/quotes/pricing.test.ts` (per unit, m², metre, pieces, fixed price, rounding, limits).
3. **Validation, snapshot, saved helpers** — `validation.ts` (`isValidProduct`, `isValidLine`, `customProductErrors`, `draftLineState` per item), `snapshot.ts` (model quantities for every unit; new draft items with empty measure texts), `saved.ts` (`cleanQuoteInput`, `isUnchanged`, `draftFromQuote`). Tests: `validation.test.ts`, `saved.test.ts`, `snapshot` tests.
4. **Reading old data** — `parse.ts`: upgrade lines with `widthCm`/`lengthCm` to per-item measures; draft schema v2 with v1 migration (`app/data/draft-store.ts`). Tests: old quote and v1 draft fixtures keep their totals.
5. **History and WhatsApp** — `shared/history/diff.ts`, `format.ts`, `types.ts` (per-item measures and quantities), `whatsapp.ts`. Tests: `history.test.ts`, `whatsapp.test.ts`.
6. **Server** — `server/quotes/request.ts` (item `widthCm`/`lengthCm`, refuse line-level measures), `server/catalog/request.ts` (accepts `perMeter` through shared validation). Tests: `test/unit/server/quotes-request.test.ts`, `catalog-request.test.ts`; emulator: `quotes-store`, `quotes-api`, `catalog-api` new cases.
7. **Cadastros screens** — `ItemForm.vue` (Por metro), `ModelForm.vue` (stepper for every item), `ModelCard.vue` ("n ×" always). Tests: `test/nuxt/catalog/*`.
8. **Quote screens** — `LineCard.vue` (per-unit list with steppers; measures block per measured item with price, stepper, width × length or metragem; centred product quantity), measures dialog when adding a model (`ModelPicker.vue` / `AddProductDialog.vue`, tentative), `CustomProductForm.vue` (measures and pieces per item, "n ×" titles), `QuoteEditor.vue`, `QuoteView.vue`, `EditQuoteDialog.vue`. Tests: `test/nuxt/quotes/*`.
9. **E2E and docs** — `test/e2e` (one quote with the three units on the three viewports); update `docs/business/spec.md`, `04-catalog.md`, `05-quotes.md`, `docs/architecture/overview.md`, `docs/api/` collections.
10. **Validation** — independent review (TJ validation skill), CI `Backend tests`, PR to `dev` with the "Comunicar ao usuário" section.

## Impacts

| Area | Impact |
|---|---|
| API | Same routes; new `perMeter`; per-item measures in quote payloads; line-level measures refused. |
| Data | Firestore quote shape changes; old quotes upgraded on read; draft schema v2 with migration. |
| Security | None new; strict parsing extended. |
| Screens | Cadastros (item, model), Simulação, Salvos, WhatsApp text. Coordinate with whoever maintains the screens. |

## Acceptance criteria

- Spec rules and examples priced exactly (unit tests).
- Old quotes and v1 drafts open with the same totals.
- All checks pass: `lint`, `typecheck`, `test`, `build`, CI emulator suite; E2E run by the reviewer if not runnable here.

## Approval

Approved 2026-12-16.
