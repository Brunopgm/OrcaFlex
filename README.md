# OrcaFlex

Quoting app for the Brazilian market: build quotes from catalog items and fixed models, priced by quantity and m², then save, edit and send them via WhatsApp. UI in Brazilian Portuguese.

- Business rules: [docs/business/spec.md](docs/business/spec.md)
- Architecture: [docs/architecture/overview.md](docs/architecture/overview.md)
- Decisions: [docs/decisions/](docs/decisions/)

## Screens

- **Entrar** (`/login`): Google sign-in (Firebase Authentication); every other page requires it. "Sair" in the navigation signs out and clears the quote being built.
- **Orçamentos** (`/orcamentos`): Simulação tab — customer, product lines (catalog model or custom product), measurements in metres, line prices and total; the quote being built is kept in the browser; save, send via WhatsApp, clear. Orçamentos salvos tab — saved quotes newest first, one filter for customer name or phone, and the "Orçamento N" dialog to edit the customer and products (lines keep the prices they were saved with).
- **Cadastro de itens** (`/cadastros`): catalog items and models.

## Stack

Nuxt 4 (single app, browser-rendered pages, `server/api` routes on Firestore with the Firebase Admin SDK), Firebase Authentication (Google), Nuxt UI v4, TypeScript, Vitest, Playwright.

## Requirements

Node `^22.22.3 || ^24.15.0 || >=26.0.0` (required by Nuxt 4.7). Java 21+ for the Firestore emulator (`test:emulator`, `test:e2e`, local development). Local setup with the emulators: [`docs/api/README.md`](docs/api/README.md).

## Commands

```bash
npm install
npm run dev          # http://localhost:3000
npm run lint
npm run typecheck
npm test             # Vitest (unit + Nuxt environment)
npm run test:emulator  # Firestore rules, Admin SDK, sign-in and API tests (emulators, Java 21+)
npx playwright install chromium   # once, before e2e
npm run test:e2e     # Playwright: phone, tablet, desktop (starts the emulators, builds the app, serves it on port 3100)
npm run build
```

## Deploy

Firebase App Hosting ([ADR 0004](docs/decisions/0004-firebase-app-hosting.md)): the `dev` branch deploys to `orca-flex-dev`. Nothing is deployed to production (`orca-flex`) until users and roles exist ([ADR 0005](docs/decisions/0005-screens-on-api-and-google-login.md)); the phase-1 static Hosting deploy was retired. Firestore rules, indexes and the emulator are described in [`firebase/README.md`](firebase/README.md). Running and validating the API locally: [`docs/api/README.md`](docs/api/README.md).

## Security

- No secrets in the repository. Configuration via environment variables; `.env` is git-ignored.
- Customer name, phone and email are personal data: fictitious only in tests and fixtures; never logged.
- Every `/api` request needs a Firebase sign-in, checked on the server. **Any Google account can sign in** until users and roles exist (step 7), so the database holds **fictitious data only** and nothing is deployed to production.
- The quote being built stays in the browser (`localStorage`, unencrypted) until it is saved, cleared or "Sair" is pressed.
