# Feature spec — Step 4: Catalog screen (Cadastros)

- Status: **approved** on 2026-12-12 (TJ brainstorming)
- Roadmap step: 4 (depends on 1 and 2)
- Business rules: `docs/business/spec.md` (sections 3, 5 and 6). Storage: `docs/decisions/0002-phase-1-local-storage.md`.
- Approved layout: screen "Cadastro de itens e modelos" in https://claude.ai/artifact/ApSKtCt7QhWQWhZ496zPF7

## Problem and outcome

Users need to create, edit and delete the catalog items and models that quotes are built from. Changes are saved in the browser (`localStorage`) and later feed the add-product dialog (step 5).

## Requirements

### App frame

- Sidebar on desktop and ☰ menu on phones, with two links: **Orçamentos** and **Cadastro de itens**. "Sair" stays hidden until login exists.
- Until step 5, **Orçamentos** opens a placeholder page.

### Cadastros page

- Title "Cadastros" and the layout's description text.
- Tabs **Itens (n)** and **Modelos (n)**, where n is the current count.
- Lists are shown in creation order.
- **Itens tab:** "Novo item" button; table with Nome, Cobrança (Por m² / Por unidade), Valor (`R$ 180,00 / m²`, `R$ 45,00 / un`) and Ações (edit, delete). The table scrolls inside its own box on small screens.
- **Modelos tab:** "Novo modelo" button; one card per model with its name, item chips and edit/delete buttons. Per-unit quantities above 1 are shown on the chip (e.g. "Roldanas × 4"); a fixed price, when set, is shown on the card.
- No demo note (removed 2026-12-14 with the sample data).

### "Novo item" / "Editar item" dialog

- Fields: Nome do item; Como é cobrado (Por metro quadrado / Por unidade); Valor (R$, with the unit suffix).
- Buttons: Salvar item, Cancelar.

### "Novo modelo" / "Editar modelo" dialog

- Fields: Nome do modelo; Itens do modelo (searchable picker "Adicionar item", each added item removable, per-unit items with a quantity field); Preço fechado (opcional) with the hint "Deixe vazio para somar os itens".
- Hint from the layout: items per m² ask for width and length when the model is added to a quote.
- Buttons: Salvar modelo, Cancelar.

### Rules

| Rule | Behaviour |
|---|---|
| Unique names | Item names are unique among items, model names among models, comparing without case, accents or surrounding spaces. Duplicate → "Já existe um item com esse nome" / "Já existe um modelo com esse nome". |
| Required name | Empty or blank name → clear message. |
| Item price | Integer cents ≥ 0, entered as R$ with a decimal comma. Empty, negative or non-numeric → clear message. |
| Model items | At least 1 item; the same item at most once. |
| Per-unit quantity | Integer ≥ 1. |
| Fixed price | Optional; when filled, integer cents ≥ 0. |
| Delete item used by a model | Blocked, with a message naming the models that use it. |
| Change per m² ↔ per unit | Allowed only while no model uses the item. |
| Delete confirmation | Every delete asks for confirmation first. |
| Effect on quotes | Edits and deletes never change saved quotes or lines already in a quote being built (price snapshot). |

### First use

The catalog starts empty (amended 2026-12-14). The 9 items and 4 models from `docs/business/spec.md` section 3 are now only the test fixture `test/support/sample-catalog.ts`. Per-unit quantities: **Roldanas × 4** in Janela Stanley and Janela Stanley com tela; every other per-unit item × 1.

### Storage

Extends ADR 0002:

- **Separate keys** for the catalog and the saved quotes, each with a schema version. Older known versions are converted.
- **Unreadable data, per key:** each key has its own single backup copy (a newer backup of that key replaces the older one). Only the unreadable key resets: the catalog and the quote list to empty. The other key is untouched. A warning is shown.
- **Backup cannot be written** (e.g. storage full): the original is left untouched, a permanent banner says data can't be saved in this browser right now, and **saving is disabled** for that data so the original is never overwritten.
- **Save fails** (storage full or blocked): an error is shown and the dialog keeps what was typed.
- **Each save re-reads** the latest stored data and changes only the record being saved.
- **Revisions (stale saves):** every item, model and quote carries a revision number that increases on each save. If the record changed or was deleted since the dialog opened, the save is refused with a message to reopen it.
- Delete-blocking and the per m² ↔ per unit check run against the **freshly re-read** data, not the tab's copy.
- When another tab saves, the open tab refreshes the lists; open dialogs and half-filled forms are untouched.

## Approach

| Part | Location | Notes |
|---|---|---|
| Catalog types and rules | `shared/` | Pure TypeScript: name normalisation, validation, delete/unit-change checks. No Vue/Nuxt imports. |
| Data-access interface | `app/` | Catalog part of the repository interface (quotes come in step 5), with a `localStorage` implementation (keys, versions, backups, revisions, cross-tab refresh). The future API contract. |
| Screens and dialogs | `app/pages`, `app/components`, `app/layouts` | Vue `<script setup>` + Nuxt UI; UI text in pt-BR. |

## Tests (TDD)

- **Unit:** name normalisation and uniqueness; validation of names, prices, quantities, model items and fixed price; blocked delete; unit change only when unused; storage (first-use seed, separate keys, version conversion, per-key backup and reset, backup that cannot be written → saving disabled, failed save, each save changes only its record, revision conflict, checks against re-read data).
- **Component (Nuxt environment):** item and model dialogs with their validation messages; blocked-delete message; delete confirmation; "saving disabled" banner; "save failed" error.
- **End-to-end on phone, tablet and desktop:** create, edit and delete an item and a model; blocked delete; duplicate name; reload keeps changes; second tab refreshes after a save and a stale save is refused; no horizontal page scroll and touch targets ≥ 44 px on every screen and dialog. Each test starts with empty `localStorage`.

## Out of scope

Quote screens and the add-product dialog (step 5); Firebase; login; import/export of the catalog; reordering or sorting lists; bulk actions.

## Open questions

None.
