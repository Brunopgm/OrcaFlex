# Feature spec — Step 8: Employee permissions and record history

- Status: **approved** 2026-12-16 (TJ brainstorming in chat; proposal approved as written, including "legacy quotes: admin-only edit" and the panel name "Alterações").
- Branch: `feat/stores-and-roles` (same branch as step 7, on request). Amends step 7's role definition (`docs/features/07-stores-and-roles.md`, ADR 0007): "employee: everything but Equipe" becomes the table below.
- Decision record: `docs/decisions/0008-employee-permissions-and-history.md`. Plan: `docs/plans/08-permissions-and-history-plan.md`.

## Problem and outcome

Since step 7 an employee can change and delete anything in the store's catalog and edit any quote. Stores want employees to sell (build, save and fix their own quotes) without touching prices or other people's quotes, and want to see who changed what and when.

Done means:

1. The server refuses every catalog write by an employee and every quote edit by an employee who did not create that quote. The screens hide what the person cannot do.
2. Each create, edit and delete of a quote, item or model leaves a history entry (who, when, what changed), shown per record in an "Alterações" panel.
3. The "Orçamentos salvos" tab is called "Histórico".

## Permissions

| Action | Admin | Employee |
|---|---|---|
| Read catalog and every quote of the store | yes | yes |
| Create, edit, delete items and models | yes | **no** (`403 forbidden`) |
| Create (save) a quote | yes | yes |
| Edit a quote | any | **only quotes they created** (`403 forbidden` otherwise) |
| Delete anything | yes (catalog) | **no** |
| Read the "Alterações" of a record | yes | yes |
| Equipe | yes | no (unchanged) |

Rules:

1. **Creator.** Each new quote stores `createdBy: { email, name? }`, taken by the server from the verified sign-in (never from the request body). An edit keeps it.
2. **"Created by them"** compares the signed-in email with `createdBy.email` (trimmed, lower case).
3. **Quotes saved before this step** have no `createdBy`: only admins may edit them. The screens show "Criado por —".
4. **Role changes** apply on the next request, as in step 7.
5. Quotes cannot be deleted by anyone (unchanged: there is no delete).

## Record history

### What is recorded

One entry per successful create, edit or delete of a quote, item or model, written **in the same Firestore transaction** as the change (no change without its entry, no entry without its change). Entries are append-only: no route edits or deletes them.

| Record | created | updated (only what changed) | deleted |
|---|---|---|---|
| Item | name, unit, price | name, unit, price (before → after) | name |
| Model | name, fixed price, items with quantity | name, fixed price, items added / removed / quantity changed | name |
| Quote | total, products with quantity | total; products added / removed; quantity, width, length per product; **"customer name/phone/email changed" without the values** | — (no delete) |

A save the server receives with nothing changed still counts as an edit and records an entry with no changes ("Salvou sem alterações"). The screens never send one: the quote dialog detects an unchanged quote and saves nothing, so this entry only appears for direct API calls.

Customer data is **never** copied into history: a correction of a phone number must not leave the old number stored elsewhere.

### Who

Each entry stores the actor's email and Google name. The panel shows the name (or the email when the account has no name) and the role at the time ("admin" / "funcionário").

### Screens

- **Cadastros** (items table and model cards) and **Histórico** (saved quotes): a history button (clock icon, label "Ver alterações de …") on every record, for every member.
- It opens a side panel (`USlideover`) titled "Alterações · <record>" with a timeline, newest first: date and time, who, action ("Criou", "Editou", "Excluiu") and one line per change, e.g. "Preço: R$ 120,00 → R$ 135,00", "+ 2 × Janela de correr", "Telefone do cliente alterado".
- Loading, empty ("Nenhuma alteração registrada.") and error states, as the other server lists.
- A deleted item or model keeps its history in Firestore; this step has **no screen** for deleted records (out of scope).

### Other screen changes

- Orçamentos: the tab "Orçamentos salvos" becomes **"Histórico"**. The list gains a "Criado por" column. For quotes the person cannot edit the pencil is replaced by an eye button "Ver orçamento N" that opens the quote read-only.
- Cadastros for employees: no "Novo item" / "Novo modelo", no edit or delete buttons, and the note "Somente administradores alteram os cadastros."

## API changes

| Route | Change |
|---|---|
| `POST/PUT /api/catalog/items[/:id]`, `DELETE /api/catalog/items/:id`, same for `models` | Store admin only: employee → `403 { reason: 'forbidden' }`. |
| `POST /api/quotes` | Response `Quote` gains `createdBy: { email, name? }`. |
| `PUT /api/quotes/:id` | Employee editing a quote not created by them (or a legacy quote) → `403 forbidden`. Checked inside the transaction, after `notFound` and before `conflict` (a stale revision on someone else's quote still answers `403`). |
| `GET /api/quotes` | Each quote may carry `createdBy`. |
| `GET /api/history?entity=quote|item|model&id=<recordId>` (new) | Any member of an active store → `200 { entries: HistoryEntry[] }`, newest first, at most 200. Bad query → `400 badRequest`. Only the caller's store. |

`HistoryEntry`: `{ id, entity, entityId, label, action: 'created'|'updated'|'deleted', at, by: { name, role }, changes: HistoryChange[] }`. The actor's email is stored but **not returned** (`by.name` falls back to the email only when the account has no name).

## Data changes (Firestore)

- `stores/{storeId}/quotes/{id}.createdBy` (new, optional on old documents): `{ email, name? }`.
- `stores/{storeId}/history/{autoId}` (new collection): `{ entity, entityId, label, action, at, by: { email, name?, role }, changes }`. Queried by `entityId` only (single-field index, no composite index needed).
- Firestore rules stay deny-all.

## Personal data

- New: member email and name on quotes (`createdBy`) and history entries (`by`). Customer data is not copied into history. Nothing is logged.
- Every store member can see the names of coworkers who created quotes or changed records, and the email of the quote creator (needed to know which quotes they may edit). Employees still cannot open Equipe.

## Out of scope

- A screen for deleted records' history, filters or a store-wide activity feed.
- Deleting quotes; restoring an old version from history.
- Backfilling `createdBy` on existing quotes.
