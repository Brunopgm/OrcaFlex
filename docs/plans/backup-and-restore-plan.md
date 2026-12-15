# Plan — Firestore backups and restore test

- Status: **planned**, 2026-12-15. Not started: the databases hold fictitious data only.
- **Trigger:** before the first real customer data reaches Firestore, i.e. together with step 7 (users and roles, `orca-flex` in use; ADR 0005). Nothing here is needed while only fictitious data exists.
- Applies to the production project `orca-flex`. `orca-flex-dev` gets no scheduled backups (fictitious data); it is used for the first rehearsal (step 2).

## Why

Today there is no backup of any Firestore database. The phase-1 `localStorage` backup copies were retired in step 3c. Once real quotes exist (customer data, quote numbers that must not be reused), a deleted collection, a bad migration or a buggy release would be unrecoverable.

A backup that was never restored is not a backup: the restore is rehearsed before real data arrives, then repeated on a schedule.

## Facts this plan relies on (Firestore docs, read 2026-12-15)

- Scheduled backups: one daily and one weekly schedule per database; time of day not selectable; retention up to 14 weeks; backups survive deleting the database; stored in the database's location.
- **Requires the Blaze plan.** Billed per backup storage; restores billed by backup size.
- Create a schedule: `firebase firestore:backups:schedules:create --database '(default)' --recurrence DAILY --retention 7d` (weekly: `--recurrence WEEKLY --day-of-week SUN --retention 8w`). List: `firebase firestore:backups:list`.
- Restore: `firebase firestore:databases:restore --backup 'BACKUP' --database 'NEW_DATABASE_ID'`, or console → Databases → View backups → Restore with Cloud Shell. **A restore always writes to a new database** with an unused ID; it takes some time and the database is unavailable until it finishes.
- Not in a backup: IAM settings and TTL policies (reapply after a restore). Security rules are versioned in this repository (`firebase/firestore.rules`) and must be deployed to the restored database too.
- An in-place restore guide exists in the Firebase docs; check it at the time of step 4 below, it was not reviewed for this plan.

## Steps

### 1. Turn on backups (production)

1. `orca-flex` on the Blaze plan with a budget alert.
2. Daily schedule, retention **7 days**; weekly schedule (Sunday), retention **8 weeks**.
3. Record both schedules in `firebase/README.md` and in an ADR (backups are an operations decision).

### 2. Rehearse on dev first

Before production has real data, run the whole restore test (step 3) on `orca-flex-dev`, with a one-off backup (temporary daily schedule, then removed) and fictitious data. This checks the commands, permissions and the verification script without risk.

### 3. Restore test (the procedure)

Run with a backup that is at least one day old.

1. **Pick a backup:** `firebase firestore:backups:list --project prod`. Note its name and time.
2. **Restore to a throwaway database:** `firebase firestore:databases:restore --project prod --backup '<BACKUP>' --database 'restore-test-YYYYMMDD'`. Wait until the database appears and is ready.
3. **Deploy the rules to it** (deny-all, same as production) so the copy is never readable from a browser.
4. **Verify the data** with a read-only script (to be written then: `scripts/verify-firestore.ts`, run with Application Default Credentials of an operator, never committed credentials). It must:
   - count documents in `items`, `models`, `quotes`;
   - read `counters/quotes.lastNumber` and check it is ≥ the highest quote `number`;
   - run every document through the same shared parsers the server uses (`parseCatalog`, `parseQuotes`): all must pass, including stored totals and unique quote numbers;
   - compare counts with production at the backup time (accept differences only for changes made after the backup);
   - print counts and pass/fail only, **never customer names, phones or emails**.
5. **Spot-check in the app (optional):** a preview deployment pointed at the restored database, signed in as an operator, opens the catalog and a few quotes. This needs the server to accept a database ID setting (see "Open points").
6. **Delete the throwaway database** the same day (it costs storage and holds personal data).
7. **Record the result** in `docs/operations/restore-tests.md` (date, backup used, counts, pass/fail, time taken, problems). No personal data in the record.

### 4. Real recovery (runbook, written after the first successful test)

From the test, write the emergency procedure: which backup to choose, restore to a new database, verify (step 3.4), then either switch the app to the restored database (database ID setting) or perform an in-place restore, redeploy rules, reapply TTL and IAM if any, and tell users which period of data was lost.

### 5. Repeat

- Before go-live (with the first real data).
- Every 6 months.
- After any change to stored data shapes (new fields, migrations).

## Open points (decide at step 7)

1. **Database ID setting:** the server uses the `(default)` database (`server/utils/firestore.ts`). Restoring always creates a new database, so a recovery needs either an in-place restore or a setting such as `NUXT_FIREBASE_DATABASE_ID` to point the server at the restored copy. Pick one; the second also enables step 3.5.
2. **Operator access:** who may list, restore and delete databases in `orca-flex` (IAM), separate from the Vercel service account, which must keep only Cloud Datastore User.
3. **Retention:** 7 days daily / 8 weeks weekly is a starting point; confirm against how far back the business may need to go and the cost.
