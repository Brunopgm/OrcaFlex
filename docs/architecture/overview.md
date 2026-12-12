# Architecture overview

| Layer | Location | Notes |
|---|---|---|
| Pages and components | `app/` | Vue 3 `<script setup>` + TypeScript, Nuxt UI. Browser-rendered (`ssr: false`). UI text in pt-BR. |
| Domain logic | `shared/` (planned) | Pure TypeScript (pricing, phone/name filter). No Vue or Nuxt imports. Shared by pages and server. |
| API | `server/api/` (planned) | Nuxt server routes. The API contract for the pages. Phase 1: in-memory data; later Firestore via Firebase Admin SDK. |
| Tests | `test/unit`, `test/nuxt`, `test/e2e` | Vitest (node), Vitest (Nuxt environment), Playwright (phone, tablet, desktop). |

Rules:

- Money in integer cents; measurements in integer centimetres.
- Business logic stays out of components.
- Server-only secrets stay in private runtime config; never in `app/`.
- Customer personal data: fictitious only in tests and fixtures; never logged.

See `docs/business/spec.md` for the business rules and `docs/decisions/` for decisions.
