# 0007 — Stores, sign-up approval and roles

- Status: accepted (2026-12-16, with the step 7 plan)
- Date: 2026-12-16
- Amends: `0005-screens-on-api-and-google-login.md` ("any Google account may sign in"; one shared catalog and set of quotes)
- Spec: `docs/features/07-stores-and-roles.md`

## Context

Since step 3c any Google account can sign in and everyone shares one catalog and one set of quotes, so customer personal data is readable by anyone with a Google account (the accepted risk in ADR 0005). OrcaFlex must serve many stores, each seeing only its own data, with a platform admin who controls which stores exist and a store admin who controls who works in each store.

## Decision

- **Tenancy by Firestore path.** Each store's data lives under `stores/{storeId}/` (`items`, `models`, `quotes`, `counters/quotes`). The root collections `items`, `models`, `quotes`, `counters` are retired and their fictitious data discarded.
- **The server picks the store.** On every `/api` request the server reads the membership of the verified email (`members/{emailKey}`) and its store, and builds every catalog and quote path from that store. Nothing the browser sends (path, body, header) selects a store.
- **Membership is read per request, not stored in custom claims**, so removals, role changes and suspensions apply on the next request. Cost: one or two extra Firestore reads per request.
- **Google only, verified email.** Tokens are accepted only with `sign_in_provider = google.com`, `email_verified = true`, and not revoked.
- **Platform admin** is the email in `NUXT_PLATFORM_ADMIN_EMAIL` (server-only config; `orcflex0@gmail.com` on the real projects). Missing config fails closed (`500 notConfigured`). The platform admin approves/rejects store requests, suspends/reactivates stores and can add an admin to a store for recovery; it is never a store member and cannot read store data.
- **Store roles:** `admin` (everything + team) and `employee` (everything but team). A store always keeps at least one admin. (Amended by ADR 0008: employees read everything, save quotes and edit only their own.)
- Firestore rules stay deny-all; the server is the only enforcement point.

## Consequences

- Closes the ADR 0005 accepted risk once deployed; production still needs the other step 3c follow-ups (`docs/plans/03c-review-follow-ups.md`).
- New personal data: member and requester emails and names. Not logged (server logs carry error names and codes only, never messages, which can quote `members/<email>` paths); fictitious in tests.
- Accepted residual risk: a store admin adding a person can tell an email that is free (`201`, the person is added) from one in use elsewhere (`409 unavailable`). Which store, and whether it is a pending request or the platform admin, is never revealed, and each probe leaves a person in that admin's own team.
- Emails are matched as typed (trimmed, lowercase): Gmail's dots and `+` aliases count as different emails, so Equipe asks for the email exactly as in the person's Google account.
- Every catalog/quote store function takes a store ID; a missed scope would be a cross-store leak, so emulator tests cover isolation for every route.
- Tests need Google-provider sign-ins on the Auth emulator (`accounts:signInWithIdp`) and several fictitious people (platform admin, store admin, employee, outsider).
- Manual step on `orca-flex-dev`: delete the root collections `items`, `models`, `quotes`, `counters` (fictitious data) and set `NUXT_PLATFORM_ADMIN_EMAIL` on Vercel.
