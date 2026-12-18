# Implementation plan — Step 10: Store profile and quote PDF

- Spec: `docs/features/10-store-profile-and-quote-pdf.md` (approved 2026-12-17)
- Branch: `feat/store-profile-and-quote-pdf` (from `dev` at `04abc2b`; rebase on `dev` after PR #21 is merged, before step 3)
- Validation risk: **high** — new Firestore document and API routes, quote shape (server-set fields), image upload validation, personal data in a generated file.

## Steps

Each step: tests first (TDD), then code; `npm run lint`, `npm run typecheck`, `npm test` after each. Generic wording everywhere (no trade-specific labels or examples in UI; fixtures may use the glass-shop sample catalog).

1. **ADR 0009** — PDF in the browser with `pdfmake` (lazy-loaded), Web Share API with download fallback, logo as a data URL in Firestore (limits, no SVG). Alternatives recorded: server PDF + expiring link, Firebase Storage, WhatsApp Business API.
2. **Shared profile rules** — `shared/store/types.ts` (`StoreProfile`, `StoreProfileInput`), `validation.ts` (lengths, e-mail and phone format, CNPJ/CPF digits and check digits, `validityDays` 1–365, notes ≤ 1 000, logo data URL prefix and size), `parse.ts`, `format.ts` (CNPJ/CPF and phone masks). Tests: `test/unit/store/*` (valid, empty optional fields, each invalid case, SVG and oversized logos refused).
3. **Quote fields** — `shared/quotes/types.ts` (`validUntil?`, `notes?` on `Quote`), `parse.ts` (old quotes without them), `server/quotes/request.ts` (refuse them from clients), `server/quotes/firestore-quotes.ts` (set them on the first save from the profile, keep them on later saves). Tests: unit request tests; emulator `quotes-store` (first save sets them, edit keeps them, old quote reads fine).
4. **Server profile store and routes** — `server/access/collections.ts` (`settings/profile` path helper), `server/store/firestore-profile.ts` (read with defaults, save with revision in a transaction, logo magic-byte check), `server/api/store/profile.get.ts` and `profile.put.ts` (admin guard). Tests: `test/unit/server/store-profile-request.test.ts`; emulator: admin saves, employee gets 403, conflict 409, other store isolated, invalid logo 400.
5. **Data access in the app** — `app/data/` profile repository (`useStoreProfile`: load, save, error states). Tests: `test/nuxt/store/*` with mocked `$fetch`.
6. **"Dados da loja" screen** — `app/pages/loja.vue`, `app/components/store/StoreProfileForm.vue`, `LogoPicker.vue` (type check, canvas resize to 400 px, re-encode, size limit, preview, remove), menu entry for admins in `AppNavigation.vue`, redirect for employees. Tests: `test/nuxt/store/*` (fields, errors, logo flow with a tiny fixture image, admin-only menu).
7. **PDF document** — `app/pdf/quote-document.ts`: pure function `quoteDocument(quote, profile, now)` → pdfmake definition (header with filled fields only, number/dates, customer, product blocks with "n × item" and measures, fixed price, total, notes, page numbers; `unbreakable` product blocks). Uses `itemsDetail`/money formatters from `shared/`. Tests: `test/unit/pdf/quote-document.test.ts` on the definition (no binary snapshots): fields present/absent, old quote validity fallback, long notes, no customer data in the file name.
8. **Generate and send** — `app/pdf/quote-pdf.ts` (dynamic `import('pdfmake')`, fonts, blob), `app/composables/useQuotePdf.ts` (`share`: `navigator.canShare({ files })` → `navigator.share`; else download + current WhatsApp text link; user-cancelled share is not an error). Buttons in `QuoteActions.vue` / saved quotes list ("Enviar PDF", "Baixar PDF", "Enviar texto pelo WhatsApp"). Tests: `test/nuxt/quotes/quote-pdf.test.ts` with mocked share/download.
9. **E2E and docs** — `test/e2e/store-profile.spec.ts` (admin fills data and logo; employee has no menu entry) and `quote-pdf.spec.ts` (download on desktop viewport; PDF text checked with `pdfjs`; mobile viewport shows "Enviar PDF"); responsive checks on phone, tablet and desktop. Update `docs/business/spec.md`, `docs/architecture/overview.md`, `docs/api/` (Postman collection for the profile routes), `.tj/project-spec.md` if needed.
10. **Validation and PR** — independent review (TJ validation), bundle size check (pdfmake only in its lazy chunk), all checks, PR to `dev` with the "Comunicar ao usuário" section.

## Impacts

| Area | Impact |
|---|---|
| API | New `GET`/`PUT /api/store/profile`; quotes gain server-set `validUntil`/`notes`; clients sending them get `400 badRequest`. |
| Data | New `stores/{id}/settings/profile` document; optional fields on quotes; old quotes readable; draft unchanged. |
| Security | Image upload (type, size, magic bytes, no SVG); admin-only writes; no public links; nothing logged. |
| Personal data | Customer data goes into a file the user shares on purpose; file name has no customer data. |
| Screens | New "Dados da loja"; send/download buttons on quotes. Coordinate with whoever maintains the screens. |
| Bundle | `pdfmake` (~1 MB with fonts) only in a lazy chunk. |

## Acceptance criteria

- Any store, of any trade, can fill only its name and get a clean PDF; filled fields appear, empty ones leave no gaps or labels.
- PDF content matches the saved quote exactly (items, quantities, measures, totals).
- Old quotes produce a PDF.
- Employee cannot change store data (server and screen).
- All checks pass: `lint`, `typecheck`, `test`, `build`, CI emulator suite; E2E run by the reviewer if not runnable here.

## Approval

Approved 2026-12-17 with the logo in Firebase Storage (structure ready; bucket configured later) and the PDF colour.

## To finish the logo setup (later)

1. Enable Firebase Storage in `orca-flex-dev` (and later `orca-flex`).
2. Give the server's service account **Storage Object Admin** on that bucket.
3. Set `NUXT_FIREBASE_STORAGE_BUCKET` on Vercel (e.g. `orca-flex-dev.firebasestorage.app`) and redeploy.
4. Deploy the rules: `npx firebase deploy --only storage --project orca-flex-dev`.
