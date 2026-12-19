# Feature spec — Step 10: Store profile and quote PDF

- Status: **approved** 2026-12-17 ("Implemente", after the PDF mockup and the "Dados da loja" canvas). Changes on approval: the logo goes to **Firebase Storage** (structure ready, bucket configured later; decision 5) and the store picks a **PDF colour** (decision 13). Implemented on `feat/store-profile-and-quote-pdf`.
- Depends on: step 9 (`docs/features/09-per-meter-and-item-quantities.md`, PR #21) — the PDF lists items with their own quantity and measures. Implementation starts after PR #21 is merged into `dev`.
- Builds on: step 7 (stores and roles, ADR 0007), step 8 (permissions and history, ADR 0008), the WhatsApp send of step 5.
- ADR: `docs/decisions/0009-quote-pdf-and-store-files.md` (PDF in the browser; logo in Cloud Storage), updates to `docs/business/spec.md`, `docs/architecture/overview.md`, `docs/api/`.

## Problem and outcome

Today "Salvar e enviar" opens WhatsApp with a text summary only (`shared/quotes/whatsapp.ts`, a `wa.me` link, which cannot carry files). Stores want to send a **PDF quote** with their own identity.

OrcaFlex is for **any kind of store**, not only glass shops (the first user is a glass shop). So nothing here may assume glass, windows or any trade: every store fills in its own data and texts, and every field but the name is optional.

Done means:

1. A store admin fills in **"Dados da loja"**: logo, contact data, default validity and default notes.
2. From a saved quote, anyone in the store can **send the PDF** (phone and tablet: share menu → WhatsApp or any app) or **download it** (any device).
3. The PDF shows the store's identity, the quote number and dates, the customer, each product with its items, quantities and measures, the total, the validity and the notes.

## Decisions to approve (assumptions)

| # | Topic | Proposal |
|---|---|---|
| 1 | Where the PDF is made | **In the browser** (`pdfmake`, loaded only when a PDF is asked for). No server route, no public link: customer data never leaves the device. Server-side PDFs with links are out of scope (they would need expiring tokens). |
| 2 | Sending | Phone/tablet: Web Share API with the file (`navigator.share({ files })`); the person picks WhatsApp, e-mail or any app. Where sharing files is not supported (most computers): the PDF is **downloaded** and WhatsApp opens with the text, as today. |
| 3 | Buttons | Saved quotes: **"Enviar PDF"** and **"Baixar PDF"**. After "Salvar e enviar": the same choice in a menu under the button; WhatsApp is no longer opened automatically (changed 2026-12-18). |
| 4 | Store data fields | Shown name (default: the store name), **CNPJ ou CPF**, phone/WhatsApp, e-mail, address (one free-text field), website or social profile (one field), logo. All optional except the shown name. No trade-specific fields. |
| 5 | Logo | PNG or JPEG only (**no SVG**: it can carry scripts). Resized in the browser to at most 400 × 400 px and re-encoded; at most 150 KB after resizing. **Kept in Firebase Storage** (`stores/{storeId}/logo`), uploaded and read only through the API; until the bucket is configured (`NUXT_FIREBASE_STORAGE_BUCKET`) uploads answer `503 logoUnavailable` and the screen says so. |
| 6 | Validity | A store default in days (1–365, default **7**). On each save the quote stores its **"Válido até"** date (save date + default days), so an old quote's PDF does not change when the default changes. |
| 7 | Notes | One store default text, up to 1 000 characters (payment terms, warranty, delivery… each store writes its own). **Copied into the quote on its first save**, like the validity, so old PDFs stay the same. |
| 8 | Editing per quote | **Out of scope** in this step: validity and notes come from the store defaults. Possible follow-up: edit them in the quote editor. |
| 9 | Who edits store data | **Store admins** ("Dados da loja", in the menu next to "Equipe"). Employees see the data only through the PDF. The platform admin never edits it. |
| 10 | Header data in old quotes | Logo, name and contacts come from the **current** store profile (a store that changes phone wants the new one on every PDF). Only validity and notes are frozen per quote. |
| 11 | History | Store data changes are **not** recorded in the history panel in this step. |
| 13 | PDF colour | One of 5 fixed colours (verde-azulado, azul, vinho, laranja, grafite), default verde-azulado. A fixed palette keeps every PDF readable. |
| 12 | Personal data | The PDF has the customer's name, phone and e-mail. File name **without** customer data: `Orcamento-<number>.pdf`. Nothing from the PDF or profile is logged. |

## Behaviour

### "Dados da loja" (`/loja`, admins)

- Form with the fields of decision 4, "Válido por (dias)" and "Observações padrão".
- Logo: "Escolher imagem", preview, "Remover logo". Wrong type: "Use uma imagem PNG ou JPG." Too big after resizing: "A imagem é grande demais. Use uma menor."
- Save with revision check (step 8 rule): if someone else saved first, "Os dados da loja foram alterados por outra pessoa. Abra de novo."
- An employee opening `/loja` is sent to Orçamentos.

### The PDF (A4, portrait)

1. **Header**: logo (if any), shown name, CNPJ/CPF, phone, e-mail, address, site — only the filled ones.
2. **"Orçamento Nº <n>"**, "Data: <dd/mm/aaaa>", "Válido até: <dd/mm/aaaa>".
3. **Cliente**: name, phone, e-mail (if any).
4. **Produtos**: one block per product — "<qty> × <name>", its items as "n × item" with their measures ("1 × Vidro A 1,00 × 1,20 m", "2 × Perfil 2,40 m"), unit price and subtotal. Fixed-price models show "Preço fechado".
5. **Total**.
6. **Observações** (if any).
7. Footer: page number. No OrcaFlex branding beyond a small "Gerado com OrcaFlex" (tentative — confirm).

Long quotes break across pages without splitting a product block when it fits on one page.

### Old quotes

Quotes saved before this step have no "Válido até" or notes: the PDF uses the save date + the current default days, and the current default notes, and says nothing else. They get their own values on their next save.

## Data and API (to report — CLAUDE.md)

- **Firestore**: new document `stores/{storeId}/settings/profile` `{ displayName, document, phone, email, address, website, validityDays, defaultNotes, pdfColor, hasLogo, revision, updatedAt, updatedBy }` (empty texts as `''`; document and phone as digits).
- **Storage**: `stores/{storeId}/logo` (PNG/JPEG), private; rules in `firebase/storage.rules` deny every browser.
- **Quotes**: new optional fields `validUntil` (`YYYY-MM-DD`) and `notes` (string ≤ 1 000), set by the **server** on the first save from the profile (clients cannot send them; `400 badRequest` if they do). Old quotes stay readable.
- **API**: `GET /api/store/profile` → `{ profile, logoUploads }` (any member); `PUT /api/store/profile` (admin; body = every profile field + `revision`; errors `400 badRequest`, `400 invalid` with field errors, `403 forbidden`, `409 conflict`); `GET /api/store/logo` → `{ dataUrl }` or `404 notFound` (any member); `PUT /api/store/logo` `{ dataUrl }` (admin; `400 invalid { errors: { logo } }`, `503 logoUnavailable`); `DELETE /api/store/logo` (admin). `GET /api/quotes` returns `validUntil`/`notes` when present.
- **Draft `localStorage`**: unchanged.
- **Security**: logo validated on the server too (data URL prefix `data:image/png;base64,` or `data:image/jpeg;base64,`, decoded size ≤ 150 KB, magic bytes checked). Texts are rendered as text in the PDF and screens (no `v-html`). The store's own CNPJ/CPF, phone and e-mail are business data shown on every PDF; still never logged.

## Out of scope

Editing validity/notes per quote; e-mail sending from the server; WhatsApp Business API; PDF templates; store data history.

## Open questions

- Keep the "Gerado com OrcaFlex" footer? (kept for now)
- Employees editing store data: **no**, admins only (confirmed 2026-12-17).
