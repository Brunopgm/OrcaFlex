# OrcaFlex

Quoting app for the Brazilian market: build quotes from catalog items and fixed models, priced by quantity and m², then save, edit and send them via WhatsApp. UI in Brazilian Portuguese.

- Business rules: [docs/business/spec.md](docs/business/spec.md)
- Architecture: [docs/architecture/overview.md](docs/architecture/overview.md)
- Decisions: [docs/decisions/](docs/decisions/)

## Stack

Nuxt 4 (single app, browser-rendered, API in `server/api`), Nuxt UI v4, TypeScript, Vitest, Playwright.

## Requirements

Node `^22.21.0 || ^24.11.0 || >=26.0.0`.

## Commands

```bash
npm install
npm run dev          # http://localhost:3000
npm run lint
npm run typecheck
npm test             # Vitest (unit + Nuxt environment)
npx playwright install chromium   # once, before e2e
npm run test:e2e     # Playwright: phone, tablet, desktop
npm run build
```

## Security

- No secrets in the repository. Configuration via environment variables; `.env` is git-ignored.
- Customer name, phone and email are personal data: fictitious data only in tests, fixtures and logs.
