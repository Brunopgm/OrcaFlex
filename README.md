# OrcaFlex

Quoting app for the Brazilian market: build quotes from catalog items and fixed models, priced by quantity and m², then save, edit and send them via WhatsApp. UI in Brazilian Portuguese.

- Business rules: [docs/business/spec.md](docs/business/spec.md)
- Architecture: [docs/architecture/overview.md](docs/architecture/overview.md)
- Decisions: [docs/decisions/](docs/decisions/)

## Screens

- **Orçamentos** (`/orcamentos`): Simulação tab — customer, product lines (catalog model or custom product), measurements in metres, line prices and total; the quote being built is kept in the browser; save, send via WhatsApp, clear. Orçamentos salvos tab — saved quotes newest first, one filter for customer name or phone, and the "Orçamento N" dialog to edit the customer and products (lines keep the prices they were saved with).
- **Cadastro de itens** (`/cadastros`): catalog items and models.

## Stack

Nuxt 4 (single app, browser-rendered; phase 1 stores data in `localStorage`, `server/api` arrives with Firebase), Nuxt UI v4, TypeScript, Vitest, Playwright.

## Requirements

Node `^22.22.3 || ^24.15.0 || >=26.0.0` (required by Nuxt 4.7).

## Commands

```bash
npm install
npm run dev          # http://localhost:3000
npm run lint
npm run typecheck
npm test             # Vitest (unit + Nuxt environment)
npm run test:emulator  # Firestore rules, Admin SDK and catalog API tests (Firestore emulator, Java 21+)
npx playwright install chromium   # once, before e2e
npm run test:e2e     # Playwright: phone, tablet, desktop (builds the app, serves it on port 3100)
npm run build
npm run generate     # static site in .output/public (what Firebase Hosting serves)
```

## Deploy

Firebase Hosting, project `orca-flex` ([ADR 0003](docs/decisions/0003-phase-1-static-hosting.md)). GitHub Actions deploy a preview for each pull request and the live site on every merge to `main`; they need the repository secret `FIREBASE_SERVICE_ACCOUNT_ORCA_FLEX`. Firestore rules, indexes and the emulator are described in [`firebase/README.md`](firebase/README.md). Running and validating the API locally: [`docs/api/README.md`](docs/api/README.md).

## Security

- No secrets in the repository. Configuration via environment variables; `.env` is git-ignored.
- Customer name, phone and email are personal data: fictitious only in tests and fixtures; never logged.
- Phase 1 saves data in the browser (`localStorage`, unencrypted, readable by anyone using the same browser profile). The app is in beta; real data is accepted with that risk.
