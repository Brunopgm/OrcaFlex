# 0002 — Phase 1 storage in localStorage

- Status: accepted
- Date: 2026-12-12
- Amends: `0001-nuxt-single-app.md` (phase 1 only)

## Context

The catalog (items and models) must be editable in phase 1, and quotes must be saved, before Firebase exists. ADR 0001 planned phase-1 data in server memory behind `server/api`, which is lost on every server restart.

## Decision

- Phase 1 saves the catalog and quotes in the browser's `localStorage`.
- Screens use a **data-access interface** (repository). Phase 1 implements it with `localStorage`; the Firebase phase implements it with calls to `server/api` (Firebase Admin SDK on the server), without changing the screens.
- Stored data carries a schema version. On first use the sample catalog is loaded.
- Unreadable data is kept as a backup copy and the user is warned; it is never overwritten silently. A failed save shows an error and keeps what is on screen.
- Other open tabs reload stored data after a save; the quote number is taken from the latest stored data when saving.
- When Firebase arrives, phase-1 `localStorage` data is deleted, not imported; quote numbers restart on the server.
- No `server/api` routes in phase 1.

## Consequences

- Data lives only in that browser on that device: no sharing between devices or users, and clearing site data erases it.
- `localStorage` is unencrypted, readable by any script on the page and by anyone using the same browser, and phase 1 has no in-app option to erase it: use fictitious customer data only until Firebase and login exist; never render user content as HTML.
- Two tabs saving at nearly the same time can still overwrite each other (last write wins); accepted for phase 1.
- The data-access interface becomes the future API contract, so changes to it are reported as contract changes.
- Pricing and filtering stay in pure shared code, so they work the same in the browser now and on the server later.
