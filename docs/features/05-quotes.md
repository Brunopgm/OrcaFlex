# Feature spec — Step 5: Quote screens (Orçamentos)

- Status: **approved** on 2026-12-12 (TJ brainstorming)
- Roadmap step: 5 (depends on 1, 2 and 4)
- Business rules: `docs/business/spec.md` (sections 4, 5 and 6, amended by this spec). Storage: `docs/decisions/0002-phase-1-local-storage.md`.
- Approved layout: screens "Simulação (desktop)", "Simulação (celular)" and "Orçamentos salvos" in https://claude.ai/artifact/ApSKtCt7QhWQWhZ496zPF7
- Delivered in **two parts**, each with its own plan and TJ review:
  - **5a:** Simulação screen, pricing, "Adicionar produto" dialog, saving a quote, "Salvar e enviar", and the stored draft.
  - **5b:** Orçamentos salvos list, filter, and the "Orçamento N" edit dialog.

## Problem and outcome

The user builds a quote for a customer from catalog models and custom products, sees prices update live, saves it with a sequential number, optionally sends it by WhatsApp, and later finds and edits saved quotes. Everything stays in this browser (`localStorage`) until Firebase.

## Decisions taken in this brainstorming

| Topic | Decision |
|---|---|
| Delivery | Two parts, 5a and 5b (above). |
| Phone | Required. Valid when, after removing spaces, dashes, brackets and a leading `+55`/`55`, it has exactly **10 or 11 digits** (area code + number). Stored as those digits; shown as `(11) 90000-0001`. |
| After a successful save | Show "Orçamento N salvo." and clear the simulation for the next customer. |
| Limits | Width and length: 0,01 m to 10,00 m, at most 2 decimals (more decimals are refused, not rounded). Quantity: whole number 1–999. A line subtotal and the quote total must not exceed R$ 1.000.000,00. |
| Quote being built | **Saved in `localStorage`** as it changes (amends the business spec, which said it was not stored). One shared draft: a tab restores it when it opens; each change is saved; other open tabs are not changed under the user; the last tab to change it is what a reload shows. Saving the quote clears the draft. |
| Limpar | Asks for confirmation when the draft has any customer field or product; otherwise clears at once. Clears the stored draft too. |
| Measurements in custom products | **One width × length per product line**, as in the business spec. The layout's custom-product dialog asks for measurements per item; the spec wins: measurements are typed on the line card, as for models. |

## Requirements

### Orçamentos page

- Replaces the placeholder. Title per layout; two inner tabs: **Simulação** and **Orçamentos salvos**.
- In 5a, "Orçamentos salvos" shows a short placeholder; 5b fills it.
- Intro text changes from the layout's "nada é guardado até você clicar em Salvar" to: "Adicione os produtos, informe a quantidade e as medidas. O total muda na hora. O orçamento em andamento fica guardado neste navegador até você salvar ou limpar."

### Simulação (5a)

- **Dados do cliente:** Nome (required to save), Telefone (required, rule above), E-mail (opcional; when filled, a simple `nome@dominio.tld` check), Data do orçamento (automática, today, read-only, `12/12/2026`).
- **One card per product line**, in the order added:
  - name and delete (trash) button;
  - the line's items with their snapshot prices: per-m² items as `R$ 180,00 / m² · 1,20 m²`, per-unit items with their quantity when above 1;
  - Quantidade with − / + buttons and a typed value;
  - Largura and Comprimento in metres (suffix `m`), shown only when the line has a per-m² item, labelled with the first per-m² item (e.g. "Vidro A (cada unidade)") as in the layout; "Área calculada" in m² with 2 decimals;
  - Preço por unidade and Subtotal.
- **Adicionar produto** dialog:
  - First step: **Modelo fechado** or **Personalizado** (Cancelar).
  - Modelo fechado: list of catalog models with their items and an **Adicionar** button each (Voltar). The same model can be added more than once.
  - Personalizado: Nome do produto (required, at most 80 characters); Itens do produto with "Adicionar item" (searchable list ignoring accents, showing `R$ 180,00 / m²` / `R$ 45,00 / un`), per-unit quantity, remove; at least one item, each at most once; "Preço por unidade" preview of the per-unit part, with a note when per-m² items depend on the measurements; **Adicionar ao orçamento** / Voltar.
  - A new line starts with quantity 1 and, when it has per-m² items, empty measurements to fill in.
- **Resumo:** one row per line (`2 × Janela Padrão … R$ 586,00`), Total, and buttons **Salvar orçamento**, **Salvar e enviar**, **Limpar**.
- **Validation:** every field shows a clear pt-BR message when empty, negative, non-numeric or out of range. Saving is refused (with the messages shown) while the customer is invalid, there is no product, any line is invalid (e.g. missing measurements), or a subtotal/total exceeds the limit. Lines with invalid input show "—" instead of a price; the total counts only valid lines and says so.
- **Salvar orçamento:** saves the quote, shows "Orçamento N salvo." and clears the simulation and the draft.
- **Salvar e enviar:** saves as above, then opens WhatsApp (`https://wa.me/55<digits>?text=…`) in a new tab with the summary below. If the browser blocks the new tab, a message offers a link to open it. The user presses send in WhatsApp.

WhatsApp text (pt-BR, plain text):

```
Olá, Maria Souza! Segue o seu orçamento nº 4 (12/12/2026):
2 × Janela Padrão (1,00 × 1,20 m): R$ 586,00
1 × Janela Versolik (1,20 × 1,50 m): R$ 441,00
Total: R$ 1.027,00
```

### Orçamentos salvos (5b)

- Table: Nº, Cliente, Valor, Editar (pencil); newest first; scrolls inside its own box on small screens. No demo note (removed 2026-12-14).
- One filter box "Filtrar por nome ou telefone": input with digits matches the phone digits (ignoring spaces, dashes and brackets); otherwise matches the name ignoring case and accents. Empty result shows a message.
- Pencil opens **Orçamento N** dialog: "Criado em 12/12/2026"; editable Nome, Telefone, E-mail; products (tap a product to edit its quantity and measurements; delete; "Adicionar produto" with the same dialog as 5a); Total; **Salvar alterações** / **Cancelar**.
- Editing keeps each existing line's snapshot prices; products added while editing use current catalog prices.
- A quote must keep at least one product.
- Saved quotes cannot be deleted (not in the layout).

### Pricing (shared, pure, test-first)

- Integer cents; measurements in integer centimetres; area in cm².
- Per line: unit price = fixed model price, or Σ per-unit `priceCents × itemQuantity` + Σ per-m² `priceCents × areaCm2 / 10000`. Subtotal = unit price × quantity, rounded **half up once per line**. Total = Σ subtotals.
- Intermediate values can exceed JavaScript's safe integer range (R$ 1.000.000,00 × 100 m² × 999), so pricing uses exact integer arithmetic (BigInt) and returns cents.
- Shown unit price is the unrounded unit value rounded half up for display only.

### Price snapshot

- A line stores, when added: its name, origin (`model` with the model id, or `custom`), each item's id, name, pricing unit, price and per-unit quantity, and the model's fixed price if any.
- Catalog edits and deletes never change lines already in the draft or in saved quotes; recalculation after quantity or measurement changes uses the line's own snapshot.

### Storage (extends step 4 and ADR 0002)

| Key | Content |
|---|---|
| `orcaflex.quotes` (+ `orcaflex.quotes.backup`) | `{ version: 1, data: { quotes: Quote[] } }` |
| `orcaflex.draft` (+ `orcaflex.draft.backup`) | `{ version: 1, data: Draft }`: customer fields and lines as on screen, including half-typed values |

- `Quote`: `id`, `number`, `createdAt` (ISO date-time of the first save), `customer { name, phone (10–11 digits), email? }`, `lines` (snapshot as above, with quantity and measurements in cm), `totalCents`, `revision`.
- **Quote number:** the highest stored number + 1 (starting at 1), read from the latest stored data at the moment of saving.
- Same rules as the catalog for both keys: schema version; per-key single backup; unreadable data resets only that key (quotes → empty list, draft → empty) with a warning; backup that can't be written → original untouched, permanent banner, saving disabled for that key; failed save → error, screen kept; each save re-reads and changes only its record; revisions refuse stale edits (5b).
- **Draft:** saved on each change. If saving the draft fails, a non-blocking warning says the quote being built can't be kept in this browser right now; the screen keeps working. Other tabs never update their screen from the draft.
- **Other tabs:** when another tab saves a quote, the saved list refreshes (5b); the draft and open dialogs are untouched.
- **Personal data:** the draft and saved quotes hold customer name, phone and email unencrypted in this browser. Real data is accepted while the app is in beta (decided 2026-12-14); never logged. The WhatsApp link sends the quote summary (name, items, total) to WhatsApp, a third party, only when the user presses "Salvar e enviar".

### Data-access interface

- New `QuoteRepository` (future API contract): `load`, `saveQuote(input, target?)` returning the saved quote with its number, `onExternalChange`; results as typed unions like the catalog (`invalid`, `conflict`, `notFound`, `saveFailed`, `savingDisabled`, `dataReset`).
- New `DraftStore` for the stored draft: `load`, `save`, `clear`. Local only; it is not part of the future server API (the draft stays in the browser after Firebase, unless decided otherwise then).

## Approach

| Part | Location |
|---|---|
| Pricing, phone and measurement parsing, WhatsApp text, quote validation, line snapshots | `shared/quotes/` (pure TypeScript, unit-tested first) |
| `QuoteRepository`, `DraftStore` and their `localStorage` implementations | `app/data/` (reusing `versioned-store.ts`) |
| Screens, cards and dialogs | `app/pages/orcamentos.vue`, `app/components/quotes/` |

## Tests (TDD)

- **Unit:** pricing (fixed price, item sum, per-m² area, half-up per line, quantity, BigInt range, caps), measurement and quantity parsing (decimal comma, 2 decimals, range), phone normalisation and validation, email check, quote validation, snapshot independence from catalog changes, WhatsApp text and link, quote number from latest data, quotes and draft storage (seed, version, backup/reset per key, saving disabled, failed save, revisions), filter by name/phone (5b).
- **Component:** customer card validation, line card recalculation, add-product dialog (both paths), summary and save buttons, Limpar confirmation, storage warnings; in 5b the table, filter and edit dialog.
- **End-to-end on phone, tablet and desktop:** build a quote with a fixed model and a custom product, adjust quantity and measurements, see totals match the layout example (R$ 1.027,00), save and see "Orçamento 1 salvo.", Salvar e enviar opens a `wa.me` link with the text, reload restores the draft, Limpar confirmation, catalog price change does not alter a draft line, invalid input messages, 44 px touch targets and no sideways scroll on every screen and dialog; in 5b filter, edit, stale edit refused, second tab refresh.

## Out of scope

Deleting saved quotes; PDF or print; sending by email; discounts or taxes; login and Firebase; importing old data; the step-4 review suggestions S1–S4 (left open by decision; closed after the 5a validation, 2026-12-14).

## Open questions

None.
