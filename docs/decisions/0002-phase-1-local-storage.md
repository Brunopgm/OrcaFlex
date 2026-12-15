# 0002 — Phase 1 storage in localStorage

- Status: superseded by `0005-screens-on-api-and-google-login.md` (catalog and saved quotes; the draft stays in localStorage)
- Date: 2026-12-12
- Amends: `0001-nuxt-single-app.md` (phase 1 only)

## Context

The catalog (items and models) must be editable in phase 1, and quotes must be saved, before Firebase exists. ADR 0001 planned phase-1 data in server memory behind `server/api`, which is lost on every server restart.

## Decision

- Phase 1 saves the catalog and quotes in the browser's `localStorage`.
- Screens use a **data-access interface** (repository). Phase 1 implements it with `localStorage`; the Firebase phase implements it with calls to `server/api` (Firebase Admin SDK on the server), without changing the screens.
- Catalog and saved quotes use separate keys, each with a schema version; older known versions are converted; data saved by a newer app version is left untouched and saving it is disabled. On first use the catalog starts empty (amended 2026-12-14; no sample data is loaded).
- Each save re-reads the latest stored data and changes only the record being saved. The quote being built is stored as a draft under its own key (amended in step 5, `docs/features/05-quotes.md`).
- Unreadable data is handled per key: each key has its own single backup copy, only the unreadable key resets, and the user is warned; it is never overwritten silently. If the backup cannot be written, the original stays untouched, a permanent banner is shown and saving is disabled for that data. A failed save shows an error and keeps what is on screen.
- Every item, model and quote carries a revision number; a save is refused if the record changed or was deleted since its dialog was opened. Catalog rules are checked against freshly re-read data.
- When another tab saves, only the saved lists are refreshed; the quote being built, open dialogs and half-filled forms are never touched. The quote number is taken from the latest stored data when saving.
- When Firebase arrives, phase-1 `localStorage` data, including backups, is deleted, not imported; quote numbers restart on the server.
- No `server/api` routes in phase 1.

## Consequences

- Data lives only in that browser on that device: no sharing between devices or users, and clearing site data erases it.
- `localStorage` is unencrypted, readable by any script on the page and by anyone using the same browser, and phase 1 has no in-app option to erase it. The app is in beta and real customer data is accepted with that risk (decided 2026-12-14); never render user content as HTML.
- Two tabs saving at almost the same moment can still slip past the revision check or get the same quote number; accepted for phase 1 (also stated in the spec).
- The data-access interface becomes the future API contract, so changes to it are reported as contract changes.
- Pricing and filtering stay in pure shared code, so they work the same in the browser now and on the server later.
