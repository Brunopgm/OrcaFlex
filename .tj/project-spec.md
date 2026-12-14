# OrcaFlex — project spec (TJ context)

## Business

Quoting app for the Brazilian market: build quotes from catalog items and fixed models, priced by quantity and m², save, edit and send them via WhatsApp. Full rules: `docs/business/spec.md`.

## Technical

- Nuxt 4 single app, `ssr: false`; from the Firebase phase on, backend in `server/api` (`docs/decisions/0001-nuxt-single-app.md`).
- Nuxt UI v4 (pt_br locale), TypeScript, ESLint (`@nuxt/eslint`).
- Tests: Vitest (`unit` and `nuxt` projects), Playwright on phone, tablet and desktop.
- Phase 1: editable catalog and quotes in browser `localStorage` behind a data-access interface (`docs/decisions/0002-phase-1-local-storage.md`); Firebase via `server/api` later.

## Conventions

- UI text in Brazilian Portuguese; code, identifiers and docs in English.
- Money in integer cents; measurements in integer centimetres; round half up once per line.
- Every feature gets a spec in `docs/` before planning (TJ development methodology).
- Small commits on feature branches; never push without approval.

## Workflow

Follow the TJ skills and standards (tj-ai MCP): brainstorming → implementation-planning → implementation → validation.
