# Feature spec — Step 9: Per-meter pricing, item measures and item quantities

- Status: **approved** 2026-12-16 (TJ brainstorming; assumptions 1–4 approved as written). Decisions taken in chat: measures per item (option 2), per-meter length typed per item, branch covers shared rules, server and screens.
- Reference: the design canvas "OrcaFlex esboço da simulação" (Cadastros and Simulação artboards, versions of 2026-12-16). Base: `dev` at `04abc2b`.
- Will need: an ADR amendment note in `docs/business/spec.md` (pricing rules), updates to `docs/features/04-catalog.md`, `05-quotes.md`, `docs/architecture/overview.md`.

## Problem and outcome

Today an item is charged per m² or per unit; per-m² items always count once, and each product line has **one** width × length shared by all its per-m² items. Glass shops also charge items **per linear metre** (aluminium profile, rubber seal, rail), need **several pieces** of a measured item (two glass panes, four metres of profile twice), and often have measured items of **different sizes** in one product (glass and a half-size screen).

Done means:

1. An item can be charged **per metre** (`perMeter`), besides per m² and per unit.
2. Every item in a model and in a product line has a **quantity**: units for per-unit items, **pieces** for per-m² and per-metre items.
3. Each per-m² item in a product line has **its own width × length**; each per-metre item has **its own length**.
4. The product line keeps its own quantity ("Quantidade deste produto", how many identical products).

## Rules

| Unit | Model stores | Product line stores per item | Item cost per product |
|---|---|---|---|
| `perUnit` | quantity (units, 1–999) | quantity | price × quantity |
| `perSquareMeter` | quantity (pieces, 1–999) | quantity, `widthCm`, `lengthCm` | price × (width × length in m²) × quantity |
| `perMeter` (**new**) | quantity (pieces, 1–999) | quantity, `lengthCm` | price × (length in m) × quantity |

- Line unit price = sum of item costs, or the model's fixed price when set (unchanged). Line subtotal = unit price × line quantity, rounded half up once (unchanged). Exact integer arithmetic as today (`shared/quotes/pricing.ts`).
- Measures: integer centimetres, 1–1000 (existing `MIN_MEASURE_CM`/`MAX_MEASURE_CM`). Per-metre length uses the same range (0,01 m to 10,00 m per piece).
- A model's item quantity is the default; in a quote each item's quantity can be changed for that product only (the catalog does not change).
- Limits stay: subtotal and total ≤ R$ 1.000.000,00; quantities 1–999.
- Item prices: `priceCents` is per m², per metre or per unit.

## Data and contract changes

**Catalog** (`shared/catalog/types.ts`):
- `PricingUnit` gains `'perMeter'`; labels "Por metro", suffix "m" (`shared/catalog/format.ts`).
- `ModelItem.quantity`: any whole number 1–999 for every unit (was: always 1 for per-m²).
- No new fields. Existing items and models stay valid.

**Quotes** (`shared/quotes/types.ts`):
- `LineItemSnapshot` gains optional `widthCm` and `lengthCm`: required for `perSquareMeter` items, `lengthCm` only for `perMeter` items, absent for `perUnit`. `quantity` 1–999 for every unit.
- `QuoteLine.widthCm` / `lengthCm` (one measure per line) are **removed** from new saves.
- **Reading old quotes:** a stored quote whose line has `widthCm`/`lengthCm` is upgraded when read (`parseQuotes`): the line measures are copied to its per-m² items and dropped from the line. Its total is unchanged. Nothing is rewritten in Firestore until the quote is next saved.
- Draft (`localStorage`, `app/data/draft-store.ts`): per-item texts (`quantityText`, `widthText`, `lengthText`) move into each draft item; schema version 1 → 2. A version-1 draft is migrated the same way as old quotes (line measures to its per-m² items).

**API** (`/api/catalog`, `/api/quotes`): same routes, methods and errors. Payload changes:
- Items accept `pricingUnit: "perMeter"`.
- Model items accept quantity > 1 for per-m² items.
- Quote lines: items carry `quantity`, `widthCm`, `lengthCm` as in the table; line-level `widthCm`/`lengthCm` are refused (`400 badRequest`) on new saves.
- History (ADR 0008): change records compare per-item measures and quantities (`shared/history/diff.ts`, `format.ts`).

## Screens (as in the canvas)

- **Cadastros → item:** third option "Por metro" ("Pede a metragem. Ex.: perfil").
- **Cadastros → model:** each item row has a − quantity + stepper; cards show "4 × Roldanas" (quantity always shown, also "1 ×").
- **Simulação → product card:** per-unit items listed with − quantity + and "R$ x cada · total"; per-m² and per-metre items appear **only** in the measures block, each with its name, price line ("R$ 180,00 / m² · R$ 216,00") and − quantity + beside the name, then width × length (or "Metragem"); then "Quantidade deste produto" (centred); then unit price and subtotal.
- **Adding a model with measured items:** the measures dialog asks each measured item's measures and quantity.
- **Custom product:** picking a per-m² item asks width × length and "Quantidade (peças com essa medida)"; a per-metre item asks "Metragem" and pieces; list rows show "3 × Vidro A" and "2,00 × 1,00 m = 2,00 m² cada · R$ 1.080,00" (quantity always in the title).
- **Saved quotes (view and edit)** and the WhatsApp text show per-item measures and quantities.

## Security and personal data

No new personal data, routes or permissions. Server parsing stays strict (new fields typed and bounded; unknown fields refused). Totals are still computed on the server.

## Out of scope

- Perimeter-based automatic length (2 × (width + length)); lengths are typed.
- Changing prices of items already frozen in a quote.
- Migrating stored quotes in Firestore in bulk (upgraded on read, rewritten on next save).

## Assumptions (approve or change)

1. Per-metre items use the measures range 1–1000 cm per piece.
2. The custom product never has a fixed price (unchanged).
3. In a quote, per-item quantities start at the model's and can change per product; the "4 ×" in the model picker always reflects the catalog.
4. WhatsApp text: one line per measured item, e.g. "2 × Vidro A 1,00 × 1,20 m".

## Tests

Unit (pricing per unit, m², metre, pieces, fixed price; validation of every new bound; old-quote and version-1 draft upgrade; snapshot of model quantities; server parsing of the new fields and refusal of line-level measures; history diff). Nuxt component tests for ItemForm, ModelForm, LineCard, CustomProductForm, QuoteView. Emulator API tests for a per-metre item, a model with 2 glass pieces and a quote with per-item measures. E2E: one quote with per-m², per-metre and per-unit items on phone, tablet and desktop.

## Approval

Approved 2026-12-16.
