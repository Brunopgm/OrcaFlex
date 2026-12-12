# 0002 — Phase 1 storage in localStorage

- Status: accepted
- Date: 2026-12-12
- Amends: `0001-nuxt-single-app.md` (phase 1 only)

## Context

The catalog (items and models) must be editable in phase 1, and quotes must be saved, before Firebase exists. ADR 0001 planned phase-1 data in server memory behind `server/api`, which is lost on every server restart.

## Decision

- Phase 1 saves the catalog and quotes in the browser's `localStorage`.
- Screens use a **data-access interface** (repository). Phase 1 implements it with `localStorage`; the Firebase phase implements it with calls to `server/api` (Firebase Admin SDK on the server), without changing the screens.
- Catalog and saved quotes use separate keys, each with a schema version; older known versions are converted. On first use the sample catalog is loaded.
- Each save re-reads the latest stored data and changes only the record being saved. The quote being built is not stored.
- Unreadable data is kept as a single backup copy and the user is warned; it is never overwritten silently. If the backup cannot be written, the original stays untouched and the app works in memory. A failed save shows an error and keeps what is on screen.
- When another tab saves, only the saved lists are refreshed; the quote being built and open dialogs are never touched. The quote number is taken from the latest stored data when saving.
- When Firebase arrives, phase-1 `localStorage` data, including backups, is deleted, not imported; quote numbers restart on the server.
- No `server/api` routes in phase 1.

## Consequences

- Data lives only in that browser on that device: no sharing between devices or users, and clearing site data erases it.
- `localStorage` is unencrypted, readable by any script on the page and by anyone using the same browser, and phase 1 has no in-app option to erase it: use fictitious customer data only until Firebase and login exist; never render user content as HTML.
- Two tabs saving at almost the same moment can still overwrite each other or get the same quote number; accepted for phase 1 (also stated in the spec).
- The data-access interface becomes the future API contract, so changes to it are reported as contract changes.
- Pricing and filtering stay in pure shared code, so they work the same in the browser now and on the server later.
