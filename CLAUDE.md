# OrcaFlex — AI instructions

- Follow the TJ skills and standards from the `tj-ai` MCP server (brainstorming → implementation-planning → implementation → validation). Standards in use are listed in `.tj/manifest.json`.
- Project context: `.tj/project-spec.md`. Business rules: `docs/business/spec.md`. Decisions: `docs/decisions/`.
- UI text in Brazilian Portuguese; code, identifiers and docs in English.
- Report every change to `server/api` routes (path, method, payload, errors) and to stored data shape, plus any security or personal-data impact.
- Customer name, phone and email are personal data: fictitious only in tests and fixtures, never logged.
- Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`. Only report what was actually run.
