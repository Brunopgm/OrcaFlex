# OrcaFlex — Business Spec

Status: **approved** on 2026-12-12 (TJ brainstorming). Amended 2026-12-12: the quote being built is stored as a draft, phone, limits and after-save rules (step-5 brainstorming, `docs/features/05-quotes.md`); catalog editable in phase 1 with editing rules; phase-1 data in `localStorage` with failure, multi-tab and save rules; per-key backups, saving disabled when a backup can't be written, and revision checks (step-4 brainstorming, `docs/features/04-catalog.md`).
Amended 2026-12-16: stores, sign-up approval and roles (step 7, `docs/features/07-stores-and-roles.md`, ADR 0007).
Approved layout: https://claude.ai/artifact/ApSKtCt7QhWQWhZ496zPF7 (screens: Simulação desktop and phone, Orçamentos salvos, Cadastro de itens e modelos).

## 1. Problem and outcome

OrcaFlex is a general-purpose quoting app for the Brazilian market. A user builds a quote for products made of catalog items, sees the total update live, saves it, edits it later and sends it to the customer. The reference customer is a glass shop quoting windows, but a product can be anything built from catalog items.

## 2. Language

- All UI text is Brazilian Portuguese (pt-BR). Money is shown as `R$ 1.027,00`, dates as `12/12/2026`, measurements with a decimal comma (`1,20 m`).
- Code, identifiers, comments and documentation are in English.

## 3. Catalog

### Items

| Field | Rule |
|---|---|
| `id` | generated |
| `name` | required; unique among items, ignoring case, accents and surrounding spaces |
| `pricingUnit` | `perSquareMeter`, `perMeter` or `perUnit`. **Any item can be per m² or per metre**, not only glass. Can be changed only while no model uses the item. |
| `priceCents` | integer ≥ 0, price per m², per metre or per unit |

Example catalog from the approved layout. The app does **not** load it (it starts with an empty catalog); it is the test fixture `test/support/sample-catalog.ts`:

| Item | Charged | Price |
|---|---|---|
| Vidro A | per m² | R$ 180,00 |
| Vidro B | per m² | R$ 240,00 |
| Tela mosquiteira | per m² | R$ 90,00 |
| Kit de instalação padrão | per unit | R$ 45,00 |
| Kit de instalação Versolik | per unit | R$ 85,00 |
| Fechadura/trinco | per unit | R$ 32,00 |
| Trilho | per unit | R$ 60,00 |
| Roldanas | per unit | R$ 28,00 |
| Puxador | per unit | R$ 18,00 |

### Fixed models

| Field | Rule |
|---|---|
| `id` | generated |
| `name` | required; unique among models, ignoring case, accents and surrounding spaces |
| `items` | list of `{ itemId, quantity }`, at least one item, each item at most once. Every item has a quantity from 1 to 999 per model (e.g. 4 × Roldanas, 2 × Vidro A): units of a per-unit item, pieces of a per-m² or per-metre item. Measures are typed in the quote (step 9). |
| `fixedPriceCents` | optional. When set, it replaces the whole item sum of **that model only** (including the per-m² part). |

Example models: Janela Padrão (Vidro A, Kit padrão, Fechadura/trinco), Janela Versolik (Vidro A, Kit Versolik, Fechadura/trinco), Janela Stanley (Vidro A, Trilho, Roldanas, Fechadura/trinco), Janela Stanley com tela (Vidro A, Tela mosquiteira, Trilho, Roldanas, Fechadura/trinco). Sample per-unit quantities: Roldanas × 4 in both Stanley models; every other per-unit item × 1.

## 4. Quote

### Customer

- Name and phone are **required** to save; email is optional. A phone is valid with 10 or 11 digits (area code + number) after removing spaces, dashes, brackets and a leading +55; it is stored as those digits.
- The quote date is filled in automatically and is read-only.

### Product lines

A quote has one or more product lines. Each line is:

- **Fixed model** (`modelId`), or
- **Custom product** (`name` + items picked from the catalog, each with a quantity). Custom products are always the sum of their items; they never have a fixed price.

Rules:

- `quantity` is an integer from 1 to 999. Width and length are from 0,01 m to 10,00 m (at most 2 decimals). A line subtotal and the quote total must not exceed R$ 1.000.000,00.
- **Measures per item** (step 9): each per-m² item has its own width × length and each per-metre item its own length, for one piece; the item quantity is the number of pieces. Per-unit items have no measures. Quotes saved before step 9 (one width × length on the line) are read with that size on each of their per-m² items, which keeps their total.
- The **same model can be added more than once** as separate lines (e.g. different sizes).
- Fixed-price models that include per-m² or per-metre items still ask for and store the measurements, but the measurements do not change the price.

### Pricing

- Money is always integer cents. No floating point.
- Width and length are stored as integer **centimetres**, on each item. Area (cm²) = width × length.
- Price of one unit of a line:
  - fixed model with `fixedPriceCents`: that price;
  - otherwise the sum of its items: per-unit item = `priceCents × itemQuantity`; per-m² item = `priceCents × areaCm2 / 10000 × itemQuantity`; per-metre item = `priceCents × lengthCm / 100 × itemQuantity`.
- Line subtotal = unit price × quantity, rounded **half up once per line**, to cents.
- Quote total = sum of line subtotals.
- Pricing is a pure function with no UI dependency, built test-first.

### Price snapshot

- A saved quote **keeps the prices it was made with**; its total never changes when the catalog changes.
- Products added while editing a saved quote use the current catalog prices.
- The same applies to a quote being built (not yet saved): each line keeps the items and prices it had when it was added, even if the catalog entry is later edited or deleted.
- Changing a line's quantity or measurements recalculates it with its own snapshot prices, never with current catalog prices, even if its model or items no longer exist in the catalog.

### Quote record

`id`, `number` (automatic, sequential; taken from the latest saved data at the moment of saving), `createdAt`, `createdBy { email, name? }` (the member who saved it first, set by the server; absent on quotes saved before step 8), `customer { name, phone, email? }`, `lines` (with the item prices captured at the time), `totalCents`, `revision`.

## 5. Screens (per approved layout)

### Navigation

- Sidebar on desktop (Orçamentos, Cadastro de itens); ☰ menu on phones.
- **Login** (`/login`, step 3c/6): "Entrar com Google" (Firebase Authentication, Google only, verified email). Every other screen requires a signed-in person; after signing in, the app returns to the screen that was asked for when the person may open it. "Sair" (log out) shows in the navigation with the person's name and email; it clears the quote being built on this device and returns to the login page. The quote being built is also cleared when the session ends in another tab or the person loses access to their store.
- **Stores and roles** (step 7, `docs/features/07-stores-and-roles.md`): each store has its own catalog, quotes and quote numbers, and nobody sees another store's data. After signing in, a person goes where their access allows:
  - **Platform admin** (`orcflex0@gmail.com`, a server setting): only **Lojas** (`/lojas`): pending store requests (Aprovar / Recusar) and stores (admins, status, Suspender / Reativar, "Adicionar administrador" to recover a store). Never a store's catalog or quotes.
  - **Store admin**: Orçamentos, Cadastro de itens and **Equipe** (`/equipe`): add a person by Google email as Administrador or Funcionário, change roles, remove people. A store always keeps at least one admin. An email that belongs to another store, has a pending request or is the platform admin's is refused with "Este e-mail não pode ser adicionado", never saying why.
  - **Employee** (step 8, `docs/features/08-permissions-and-history.md`): Orçamentos and Cadastro de itens, **read everything, save quotes and edit only the quotes they created**. They cannot create, edit or delete items or models ("Somente administradores alteram os cadastros."), and open other people's quotes (and quotes saved before step 8) read-only. Nobody deletes quotes.
  - **No store**: **Cadastrar minha loja** (`/cadastro-loja`, store name, unique ignoring case and accents, at most 80 characters); then **Acesso** (`/acesso`) shows "Solicitação enviada" (with "Cancelar solicitação"), "Solicitação recusada" (with "Enviar nova solicitação") or, for a suspended store, "Loja suspensa". A person in one store cannot request another; one Google account belongs to at most one store.
  - The navigation shows the store's name. Removals, role changes and suspensions apply on the person's next action.

### Simulação de orçamento

- Customer card (Nome, Telefone, E-mail (opcional), Data automática).
- One card per product line: items with prices, quantity stepper (− / +), width and length inputs with "Área calculada", unit price, subtotal, delete.
- "Adicionar produto" dialog: **Modelo fechado** (list of models, each with Adicionar) or **Personalizado** (product name, "Adicionar item" with a searchable item list, unit price preview, "Adicionar ao orçamento").
- Resumo: one row per line, total, and buttons:
  - **Salvar orçamento** — saves.
  - **Salvar e enviar** — saves, then opens a menu under the button with **Enviar PDF** (phones and tablets: the system share sheet, where the user picks WhatsApp, e-mail or any app) and **Baixar PDF**. Nothing opens by itself (no WhatsApp tab). Computers show only Baixar PDF.
  - **Limpar** — clears the simulation.
- Invalid input (empty, negative, text) shows a clear message.

### Histórico (saved quotes; called "Orçamentos salvos" until step 8)

- Table: Nº, Cliente, Criado por, Valor, Ações; newest first. Wide tables scroll inside their own box.
- Ações: pencil (edit) for quotes the person may edit, otherwise an eye ("Ver orçamento N", read-only: customer, products, total, "Fechar"); and a clock ("Ver alterações do orçamento N") for the **Alterações** panel.
- One filter box ("Filtrar por nome ou telefone"): digits match the phone ignoring spaces, dashes and brackets; text matches the name ignoring case and accents.
- Pencil opens "Orçamento N" dialog: created date, editable customer fields, products (tap to edit, delete, "Adicionar produto"), total, "Salvar alterações" / "Cancelar".

### Cadastros

- Tabs **Itens (n)** and **Modelos (n)**, each with edit and delete actions (store admins only) and a clock button for the **Alterações** panel (everyone).
- "Novo item": name, how it is charged (Por metro quadrado / Por metro / Por unidade), value.
- "Novo modelo": name, items (with per-unit quantities), optional fixed price ("Deixe vazio para somar os itens").
- The catalog is **editable in phase 1** (create, edit, delete items and models). Changes are saved in the browser (see Constraints).
- Price changes never alter saved quotes or lines already in a quote being built (price snapshot, section 4).
- Deleting an item used by any model is **blocked**, with a message naming the models that use it.
- Changing how an item is charged (per m², per metre, per unit) is allowed only while no model uses it.
- Deleting a model or item does not affect saved quotes or lines already added to a quote being built.

### Alterações (record history, step 8)

- A side panel per quote, item or model: "Alterações · <name or Orçamento N>", newest first. Each entry: date and time, who (Google name, or email when there is none) and role, action (Criou, Editou, Excluiu, or "Salvou sem alterações", only for a direct API save that changed nothing: the screens don't send those) and one line per change ("Preço: R$ 120,00 → R$ 135,00", "+ 2 × Janela de correr", "Janela: largura 0,90 m → 1,00 m", "Telefone do cliente alterado").
- Recorded by the server in the same save as the change, never edited. Customer name, phone and email are never copied into history: only which of them changed.
- A deleted item or model keeps its history, but there is no screen for deleted records yet.

### Dados da loja and quote PDF (step 10)

- **Dados da loja** (`/loja`, store admins only): name on the quote (required), CNPJ or CPF, phone/WhatsApp, e-mail, address, site or social profile, logo (PNG/JPG, Firebase Storage), validity in days (1–365, default 7), default notes (≤ 1 000 characters) and the PDF colour (5 fixed options). A live preview of the PDF sits beside the form (below it on phones). Generic for any kind of store: nothing trade-specific.
- A new quote stores **Válido até** (save date + the store's days) and the store's notes at its first save; later changes to the store defaults do not change it. Quotes saved before step 10 use the current defaults on their PDF.
- **Enviar PDF / Baixar PDF**: in the Ações column of the saved quotes list (beside edit and history on tablets and computers; inside a "…" menu with every action on phones) and after saving a quote; no longer inside the quote dialog (2026-12-18). Phones and tablets share the file (WhatsApp, e-mail, any app); computers download it. The PDF is made on the device; its file name is `Orcamento-<n>.pdf`, without customer data. "Salvar e enviar" opens the same choice in a menu (2026-12-18).

### Responsiveness

Every screen and dialog works on phone (~390 px), tablet (768–1024 px) and desktop (≥ 1280 px): fluid layout (flex/grid, no fixed pixel widths that overflow the screen), no horizontal page scroll (wide tables scroll inside their own box), touch targets ≥ 44 px, and text readable without zooming.

## 6. Constraints

- **Stack:** Nuxt 4 single app (see `docs/decisions/0001-nuxt-single-app.md`). Pages render in the browser (`ssr: false`). From the Firebase phase on, the backend is Nuxt server routes under `server/api`.
- **Since step 7 (`docs/decisions/0007-stores-and-roles.md`):** every store's catalog and quotes live under its own path in Firestore; the server takes the store from the signed-in person's membership on every request, never from the browser. Membership is read on each request (no waiting for a token refresh). The fictitious data saved before step 7 was discarded.
- **Since step 3c (`docs/decisions/0005-screens-on-api-and-google-login.md`):** the catalog and saved quotes live in Firestore and are reached only through `server/api` by a signed-in person; they are the same on every browser and device. Lists reload after each change and when the user comes back to the tab; a save of a record changed by someone else since it was opened is refused (revision check), and the server numbers quotes so numbers never repeat. A failed load shows a banner with "Tentar de novo"; a failed save keeps what was typed. Only the quote being built (draft) stays in the browser, as described below. The rest of this list describes phase 1 and applies today only to the draft.
- **Phase 1 storage (`docs/decisions/0002-phase-1-local-storage.md`, superseded by 0005 except for the draft):** catalog and quotes were saved in the browser's `localStorage`. Data stayed in that browser only and survived reloads.
  - On first use (nothing stored yet), the catalog starts **empty** (amended 2026-12-14 after the step-5a validation); the user registers items and models in Cadastros.
  - The catalog and the saved quotes are stored under **separate keys**, each with a schema version. Data saved by an older known version is converted to the current one; only corrupted data counts as unreadable. Data saved by a **newer** app version is left untouched and saving that data is disabled, with a banner asking to reload the page (amended 2026-12-14 after the step-5a validation).
  - **Unreadable data (per key):** each key has its own single backup copy (a newer backup of that key replaces the older one). Only the unreadable key resets (catalog → empty catalog, saved quotes → empty list, draft → empty simulation); the other key is untouched. A warning is shown. The original is never overwritten silently.
  - **Backup cannot be written** (e.g. storage full): the original is left untouched, a permanent banner says data can't be saved in this browser right now, and saving is disabled for that data.
  - **Save fails** (storage full or blocked, e.g. private browsing): show an error and keep what is on screen, so nothing typed is lost.
  - **The quote being built (draft) is stored** under its own key, saved on each change, so a reload restores it (amended in step-5 brainstorming, `docs/features/05-quotes.md`; replaces the layout's "nada é guardado até você clicar em Salvar"). There is one shared draft: a tab restores it when it opens, other open tabs are never changed under the user, and the last tab to change it is what a reload shows. Saving the quote or "Limpar" clears it.
  - **Saving:** each save re-reads the latest stored data and changes only the record being saved (one quote, or one item or model). It never writes back a whole list held in the tab's memory.
  - **Revisions:** every item, model and quote has a revision number that increases on each save. If the record changed or was deleted since its dialog was opened, the save is refused with a message to reopen it. Catalog rules (blocked delete, per m² ↔ per unit) are checked against the freshly re-read data.
  - **Several tabs:** when another tab saves, resets unreadable data (the warning shows in every tab) or clears the browser storage, only the saved lists are refreshed (catalog and saved quotes). The quote being built (on screen), open dialogs and half-filled forms are never touched. The quote number is taken from the latest stored data at the moment of saving.
  - **Accepted risk (phase 1):** two tabs saving at almost the same moment can still slip past the revision check (overwriting each other) or get the same quote number.
  - **Moving to Firebase:** phase-1 `localStorage` data, including backup copies, is deleted, not imported (decided 2026-12-15: it was beta data and users know it is gone). Quote numbers restart on the server.
- Pages and components access data only through a **data-access interface** (repository). Phase 1 implements it with `localStorage`; the Firebase phase replaces it with calls to `server/api` without changing the screens. Any change to that interface is reported as a future API contract change.
- Customer name, phone and email are personal data: fictitious only in tests and fixtures; never logged. `localStorage` is unencrypted on the device and anyone using the same browser can see it, and phase 1 has no option to erase it from the app. The app is in beta and real data is accepted with that risk (decided 2026-12-14).
- Never render user-entered content as HTML (no `v-html` with user data).
- No secrets in the repo: configuration via environment variables, `.env` git-ignored, `.env.example` without values.

## 7. Future (documented, not built)

- **Firebase/Firestore**: collections `items`, `models`, `quotes`, accessed only from Nuxt server routes with the Firebase Admin SDK. Firestore rules deny all direct client access (never `if true`). Service-account credentials live in Nuxt private runtime config (environment variables), never in client code. A digits-only phone field (and likely an index) for filtering.
- **Hosting** must run server code; static-only hosting is not enough once `server/api` exists. Phase 1, which has no server code, is deployed as a static site on Firebase Hosting (`docs/decisions/0003-phase-1-static-hosting.md`). The app and its API run on Vercel (`docs/decisions/0006-vercel-hosting.md`, replacing App Hosting from `0004-firebase-app-hosting.md`): Node functions in `gru1`, Firestore reached through Workload Identity Federation with Vercel's OIDC tokens (no service-account key); Firestore Standard edition in `southamerica-east1`, production mode. Configuration in `docs/features/03-firestore.md`; Firebase files are described in `firebase/README.md`.
- Until production is opened (step 7 done; the step 3c follow-ups in `docs/plans/03c-review-follow-ups.md` remain), the database holds only fictitious data (or the local emulator).

## 8. Roadmap (user-defined order)

Each step gets its own spec and plan before implementation (TJ methodology).

| # | Step | Depends on |
|---|---|---|
| 1 | Project foundation (stack, conventions, AI workflow via TJ) — **done** on `feat/setup-project` | — |
| 2 | Visual mockup — **done** (approved layout above) | — |
| 3 | Firestore setup (collections, rules, environment variables) — **configuration and dependencies** on `feat/firestore-setup` (`docs/plans/03-firestore-plan.md`); rules test and Admin SDK access written (emulator run pending). **3b** catalog API on `feat/catalog-api` (`docs/features/03b-catalog-api.md`). **3d** quotes API on `feat/quotes-api` (`docs/features/03d-quotes-api.md`). **3c** screens on the API, with Google login (step 6), on `feat/screens-on-api-login` (`docs/features/03c-screens-on-api-and-login.md`) | 1 |
| 4 | Catalog screen (items and models), on `localStorage` until 3 is done — **implemented** on `feat/catalog-screen` and validated | 1, 2 |
| 5 | Quote screen (simulation, saved quotes, edit, send), on `localStorage` until 3 is done. Part **5a** (simulation, saving, WhatsApp, stored draft) **implemented** on `feat/quote-screen` and validated; part **5b** (saved-quotes list, filter, edit) **implemented** on `feat/quote-screen` (plan `docs/plans/05b-quotes-plan.md`) and validated (APROVADO COM RESSALVAS; suggestions S1–S5 closed in `a0a94cb`) | 1, 2, 4 |
| 6 | Login — **Google sign-in** with Firebase Authentication, done together with 3c on `feat/screens-on-api-login` (`docs/features/03c-screens-on-api-and-login.md`); any Google account accepted until 7 | 3 |
| 7 | Users, roles and permissions — **stores, sign-up approval and admin/employee roles** on `feat/stores-and-roles` (`docs/features/07-stores-and-roles.md`, ADR 0007, plan `docs/plans/07-stores-and-roles-plan.md`) | 6 |
| 8 | **Employee permissions and record history** (employees read all, save quotes, edit only their own; "Alterações" panel; tab "Histórico"), on the same branch `feat/stores-and-roles` (`docs/features/08-permissions-and-history.md`, ADR 0008, plan `docs/plans/08-permissions-and-history-plan.md`) | 7 |

Screens (4, 5) arrived before login (6). Since step 7 only approved stores and their members reach store data; until the step 3c follow-ups are closed, use only fictitious data and deploy nothing to production. Firestore rules are never open.

## 9. Test strategy

- **Unit (Vitest):** pricing (fixed model, fixed price, custom product, per-m² and per-unit items), half-up rounding per line, invalid input (empty, zero, negative, text, very large), name/phone filter, catalog rules (blocked delete, unit change only when unused), price snapshot (saved quotes and lines in a quote being built keep their prices after the catalog entry is edited or deleted, including when quantity or measurements change), `localStorage` repository (first-use seed, separate keys, schema version and conversion of older versions, unreadable data kept as a single backup, backup that cannot be written, failed save, each save changes only its record, quote number from latest data).
- **Component (Vitest, Nuxt environment):** customer fields, line subtotals and total, add-product dialog, saved-quotes table, edit dialog, catalog dialogs (including the blocked-delete message), and the "unreadable data" warning and "save failed" error shown to the user.
- **End-to-end (Playwright) on phone, tablet and desktop:** fill in the customer, adjust quantity and measurements, add a fixed model, create two custom products, save, filter by name and by phone, edit via the pencil, create and edit a catalog item and see it in the add-product dialog, reload the page and still see the saved quote and the catalog change, edit a catalog price and see that a saved quote and a line already in the quote being built keep their prices, save in one tab and see the saved lists refresh in a second tab without losing the quote being built there, and "Salvar e enviar" offering the PDF menu.
- **Responsiveness checks in E2E:** on every screen and dialog, no horizontal page scroll and touch targets ≥ 44 px.
- Each E2E test starts with empty `localStorage` (a fresh Playwright browser context).
- Each implementation step starts with a failing test (TDD).

## 10. Out of scope (phase 1)

Discounts, login and roles, email sending, database, server API, hosting, syncing data between browsers or devices, multiple measurements per item within one line.

## 11. Open questions

None.
