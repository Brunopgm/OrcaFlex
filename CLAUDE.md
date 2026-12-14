# OrcaFlex — AI instructions

- Follow the TJ skills and standards from the `tj-ai` MCP server (brainstorming → implementation-planning → implementation → validation). Standards in use are listed in `.tj/manifest.json`.
- Project context: `.tj/project-spec.md`. Business rules: `docs/business/spec.md`. Decisions: `docs/decisions/`.
- UI text in Brazilian Portuguese; code, identifiers and docs in English.
- Report every change to the data-access interface, the `localStorage` data shape/version, and (later) `server/api` routes (path, method, payload, errors), plus any security or personal-data impact.
- Never render user-entered content as HTML (no `v-html` with user data).
- Customer name, phone and email are personal data: fictitious only in tests and fixtures, never logged.
- Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`, and `npm run test:emulator` for Firestore changes (needs the emulator and Java 21+). Only report what was actually run.
