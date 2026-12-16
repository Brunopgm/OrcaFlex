# OrcaFlex — project spec (TJ context)

## Business

Quoting app for the Brazilian market: build quotes from catalog items and fixed models, priced by quantity and m², save, edit and send them via WhatsApp. Full rules: `docs/business/spec.md`.

## Technical

- Nuxt 4 single app, `ssr: false`; from the Firebase phase on, backend in `server/api` (`docs/decisions/0001-nuxt-single-app.md`).
- Nuxt UI v4 (pt_br locale), TypeScript, ESLint (`@nuxt/eslint`).
- Tests: Vitest (`unit` and `nuxt` projects), Playwright on phone, tablet and desktop.
- Catalog and saved quotes in Firestore through `server/api` (Admin SDK), behind the data-access interfaces; the quote being built stays in `localStorage` (`docs/decisions/0005-screens-on-api-and-google-login.md`).
- Login: Firebase Authentication, Google only; every `/api` request needs a verified Google ID token. Multi-store (step 7, ADR 0007): each store's data under `stores/{storeId}`, store taken from the caller's membership on the server; platform admin (`NUXT_PLATFORM_ADMIN_EMAIL`) approves stores; store roles admin/employee. Fictitious data only and no production deploy until the step 3c follow-ups are closed.
- Hosting: Vercel, `https://orca-flex-sigma.vercel.app/` on `orca-flex-dev` (`docs/decisions/0006-vercel-hosting.md`; Firestore per `0004-firebase-app-hosting.md`); emulators (`demo-orcaflex`) for local work and tests (Java 21+).

## Conventions

- UI text in Brazilian Portuguese; code, identifiers and docs in English.
- Money in integer cents; measurements in integer centimetres; round half up once per line.
- Every feature gets a spec in `docs/` before planning (TJ development methodology).
- Small commits on feature branches; never push without approval.

## Workflow

Follow the TJ skills and standards (tj-ai MCP): brainstorming → implementation-planning → implementation → validation.
