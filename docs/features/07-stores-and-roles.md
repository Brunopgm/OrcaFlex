# Feature spec — Step 7: Stores, sign-up and roles

- Status: **approved** 2026-12-16 (TJ brainstorming; decisions taken in chat, assumptions 1–10 approved as written). **Implemented** on `feat/stores-and-roles` (plan `docs/plans/07-stores-and-roles-plan.md`).
- Roadmap step: 7 (users, roles and permissions). Depends on 3c/6 (`docs/features/03c-screens-on-api-and-login.md`, ADR 0005). Reference branch: `dev` at `00f3822`.
- Will need: a new ADR (multi-store data and access, amending ADR 0005 "any Google account"), updates to `docs/business/spec.md`, `docs/architecture/overview.md`, `docs/api/`.

## Problem and outcome

Today any Google account can sign in and everyone shares one catalog and one set of quotes (ADR 0005). OrcaFlex must serve **many stores**, each with its own catalog, quotes and people, and no store may see another store's data.

Done means:

1. A person signs in with Google and asks to register their store; the **platform admin** (`orcflex0@gmail.com`) approves or rejects it.
2. On approval the requester becomes that store's **admin** and can add **employees** (and other admins) by Google email.
3. Everything a store creates (items, models, quotes, quote numbers) belongs to that store only; the server enforces it on every request.
4. A signed-in person with no store sees no data.

## Decisions (taken in chat, 2026-12-16)

| Topic | Decision |
|---|---|
| Login | **Google only**, Firebase Authentication popup, as today. |
| Platform admin | `orcflex0@gmail.com`: the highest admin. Controls store registration. Configured in a server environment variable (not hard-coded), so tests and other environments can use their own account. |
| Store registration | **Request + approval.** Any signed-in Google account with no store can send "Cadastrar minha loja" (store name). The request waits; the platform admin approves or rejects it. On approval the store is created and the requester becomes its admin. |
| Adding people | **Pre-authorise by email.** A store admin types a Google email and a role in "Equipe". When that account signs in, it is in the store. The app sends no emails or invitations; the admin tells the person. |
| Membership | **One store per Google account.** |
| Platform admin and store data | The platform admin manages stores (approve, reject, suspend, reactivate) but **never reads a store's catalog or quotes** (customer personal data). |
| Roles in a store | **admin**: everything in the store + "Equipe" (add, change role, remove people). **employee**: everything in the store (catalog, quotes) except "Equipe". Amended by step 8 (ADR 0008): employees read everything, save quotes and edit only their own. |
| Existing data | The fictitious data in `orca-flex-dev` root collections (`items`, `models`, `quotes`, `counters`) is **discarded**. Each store starts with an empty catalog and quote numbers from 1. |

## Further rules (approved 2026-12-16)

These fill gaps in the decisions above; approved as written.

1. **Last admin.** A store always keeps at least one admin: the last admin cannot be removed or changed to employee (message: "A loja precisa de pelo menos um administrador").
2. **Admins can add admins.** A store admin can add people as admin or employee, and change roles.
3. **Platform-admin recovery.** If a store loses access (e.g. its only admin's Google account is lost), the platform admin can **add an admin by email** to that store. This is the only change the platform admin can make inside a store.
4. **Platform admin has no store.** `orcflex0@gmail.com` cannot be a store member; it only sees "Lojas" (requests and stores).
5. **Suspended store.** The platform admin can suspend and reactivate a store. A suspended store's people see "Loja suspensa" and no data. Its data is kept. Deleting a store is out of scope.
6. **Rejected request.** The requester sees "Solicitação recusada" and may send a new request. A person has at most one pending request. A pending request can be cancelled by the requester.
7. **Email already elsewhere.** Adding an email that already belongs to another store, or that has a pending store request, or the platform admin's email, is refused with a neutral message ("Este e-mail não pode ser adicionado") that **does not reveal which store** it belongs to.
8. **Removed or changed people.** Removal or a role change applies on the person's **next request** (no waiting for a token refresh). A removed person's draft on that device is erased on their next action, and they land on "Cadastrar minha loja", whose text tells them to ask their store admin if they work in a store that already uses OrcaFlex. (Amended 2026-12-16 after validation: the original "Sem acesso" screen was dropped because the server keeps no record of removed people, so a removed person and one who never had a store cannot be told apart.) The same erasing applies when the store is suspended.
9. **Request details.** A store request holds the store name (required, at most 80 characters, unique among stores ignoring case, accents and spaces) plus the requester's Google name and email. No CNPJ, address or phone for now.
10. **Who did what.** Not recorded on quotes or catalog records in this step (out of scope). Store and member records do keep who added/approved them and when. (Amended by step 8, `docs/features/08-permissions-and-history.md`: quotes keep their creator and every quote, item and model change is recorded.)

## Behaviour

### After signing in: where a person goes

The app asks the server who the person is (`GET /api/me`) and routes by the answer:

| Situation | Screen |
|---|---|
| Platform admin | **Lojas** (`/lojas`) only. |
| Member of an active store | The store app as today (Orçamentos, Cadastros); admins also get **Equipe** (`/equipe`). The store name shows in the navigation. |
| Member of a suspended store | "Loja suspensa — fale com o suporte do OrcaFlex." + Sair. |
| No store, no request | **Cadastrar minha loja** (`/cadastro-loja`): store name + "Enviar solicitação". |
| Pending request | "Solicitação enviada — aguardando aprovação" with the store name, "Cancelar solicitação" and Sair. |
| Rejected request | "Solicitação recusada" + "Enviar nova solicitação" + Sair. |

The route guard keeps a person on the screens their situation allows; the server enforces the same rules on every `/api` request (the guard only guides).

### Lojas (platform admin)

- **Solicitações pendentes**: store name, requester name and email, date; "Aprovar" / "Recusar" (with confirmation).
- **Lojas**: name, admin emails, status, created date; "Suspender" / "Reativar"; "Adicionar administrador" (recovery, rule 3).
- Never shows a store's catalog or quotes.

### Equipe (store admin)

- Table: email, name (once they have signed in), role (Administrador / Funcionário), added date; change role, remove (with confirmation).
- "Adicionar pessoa": Google email + role.
- An admin cannot remove themself if they are the last admin (rule 1).

### Store data

- Catalog and quotes screens behave exactly as today, but every read and write is limited to the person's store. Quote numbers are per store.
- The store a request acts on is **always taken from the server-side membership** of the signed-in email, never from the URL, body or anything the browser sends.

## Proposed approach

### Firestore model (all reached only through `server/api`, rules stay deny-all)

| Path | Content |
|---|---|
| `stores/{storeId}` | `name`, `nameKey` (normalised for uniqueness), `status` (`active` / `suspended`), `createdAt`, `approvedBy`, `revision` |
| `stores/{storeId}/items`, `/models`, `/quotes`, `/counters/quotes` | As today's root collections, moved under the store. |
| `members/{emailKey}` | `storeId`, `role` (`admin` / `employee`), `email`, `name?` (filled on first sign-in), `addedAt`, `addedBy`, `revision`. Keyed by the normalised email (lower case, trimmed), so one email = one store and pre-authorisation works before the first sign-in. |
| `storeRequests/{uid}` | `storeName`, `requesterEmail`, `requesterName`, `status` (`pending` / `rejected`), `createdAt`, `decidedAt?`. One per account. |
| `storeNames/{nameKey}` | Reservation so two stores cannot get the same name (checked in the approval transaction). |

Approving a request is one transaction: check it is still pending, the name is free and the requester has no membership; create the store, its name reservation and the admin membership; delete the request.

### Server access check

- `server/middleware/auth.ts` keeps verifying the ID token and additionally requires `firebase.sign_in_provider === 'google.com'` and `email_verified === true` (closes the step 3c follow-up "Allow only Google sign-ins"), and checks revocation (`verifyIdToken(token, true)`).
- A new access resolver reads `members/{emailKey}` and the store on each request and sets `event.context.access` = `{ kind: 'platformAdmin' } | { kind: 'member', storeId, role } | { kind: 'none' }`. Read per request (no custom claims), so removals apply at once.
- Catalog and quotes stores (`server/catalog/firestore-catalog.ts`, `server/quotes/firestore-quotes.ts`) take a `storeId` and use `stores/{storeId}/…` paths. Routes get it only from `event.context.access`.
- Errors: `403 { reason: 'noStore' }` (no active membership or a suspended store), `403 { reason: 'forbidden' }` (wrong role, e.g. an employee calling `/api/team` or a store member calling `/api/admin`).

### API changes (to be reported per CLAUDE.md)

| Route | Who | Purpose |
|---|---|---|
| `GET /api/me` | any signed-in Google account | `{ email, name, kind, store?: { name, role, status }, request?: { storeName, status } }` |
| `POST /api/store-requests` / `DELETE /api/store-requests/mine` | signed in, no store | Send / cancel a request. `409` if already a member or pending; `400 invalid` for the name. |
| `GET /api/admin/stores` | platform admin | Stores and pending requests. |
| `POST /api/admin/store-requests/:uid/approve`, `/reject` | platform admin | Decide a request. `409` if no longer pending or name taken. Approve sends `{ storeName, createdAt }` of the request as shown on Lojas and answers `409 conflict` when the request was cancelled and resent meanwhile, so a name nobody reviewed is never approved (added after the PR security review, 2026-12-16). |
| `PUT /api/admin/stores/:id` | platform admin | `{ status, revision }`: suspend / reactivate. |
| `POST /api/admin/stores/:id/admins` | platform admin | Recovery: add an admin by email. |
| `GET /api/team`, `POST /api/team`, `PUT /api/team/:emailKey`, `DELETE /api/team/:emailKey` | store admin | List, add, change role, remove people (revision checks, last-admin rule). |
| `/api/catalog/**`, `/api/quotes/**` | store member (any role) | Unchanged paths and payloads; now scoped to the member's store; new `403 noStore`. |

Data-access interfaces: `CatalogRepository` and `QuoteRepository` keep their operations; their failure reasons and load statuses gain `noStore` (and `forbidden` where relevant). New `AccountRepository` (`me`, store request) and `TeamRepository` / `StoresAdminRepository` for the new screens. `localStorage`: no shape change (`orcaflex.draft` stays version 1; it is erased on Sair and when access is lost).

### Configuration

- `NUXT_PLATFORM_ADMIN_EMAIL` (server-only private runtime config); `.env.example` gets the name without value. Missing → `/api` answers `500 notConfigured` (fail closed). Tests use a fictitious email on the Auth emulator.

### Alternatives considered

- **Custom claims for store and role**: fewer reads per request, but removals wait up to an hour (token lifetime) unless tokens are revoked; more moving parts. Rejected for now; revisit if Firestore reads per request become a cost.
- **`storeId` field on root collections** instead of subcollections: easier to forget a filter and leak data across stores. Subcollections make the store part of every path.
- **Enforcing in Firestore rules**: the browser never reaches Firestore (ADR 0004); the server is the single enforcement point, rules stay deny-all.

## Security and personal data

- Tenant isolation is enforced only on the server; every catalog/quotes Firestore path is built from `event.context.access.storeId`. Emulator tests must prove that a member of store A gets nothing from store B (lists, reads by id, updates, deletes) and that employees get `403` on team routes.
- New personal data: member and requester **emails and names**. Stored in Firestore, shown as text only (never `v-html`), never logged (logs carry `uid` or error codes only), fictitious in tests and fixtures.
- Once this ships, the ADR 0005 accepted risk ("any Google account reads every quote") is closed; production deploy still needs the other step-3c follow-ups (`docs/plans/03c-review-follow-ups.md`).
- Firestore reads per `/api` request go up by 1–2 (membership + store).

## Out of scope

- Deleting stores or exporting their data; transferring an employee between stores (remove, then add).
- More roles or per-screen permissions beyond admin/employee.
- Sending invitation or notification emails.
- Recording who created or edited each quote or catalog record.
- Store profile fields (CNPJ, address, logo) and per-store WhatsApp text.
- Billing or plans.
- Migrating existing data (discarded by decision).

## Test strategy (outline; detailed in the plan)

- **Unit:** email normalisation, access resolution, role checks, last-admin rule, store-name rules.
- **Emulator (Vitest):** cross-store isolation for every catalog and quotes route; `noStore`, `forbidden`; approval transaction (name taken, request no longer pending, requester already a member); pre-authorised member signs in and lands in the store; removal applies on the next request; non-Google or unverified tokens refused.
- **Component:** Lojas, Equipe, Cadastrar minha loja and the status screens.
- **E2E (phone, tablet, desktop):** request → platform admin approves → admin adds employee → employee sees the store's quotes but no Equipe; a second store sees none of the first store's data.

## Open questions

None.

## Approval

Approved by the developer on 2026-12-16, as written.
