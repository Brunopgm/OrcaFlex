# Step 11 — Documentation and final checks (then STOP)

Read [README.md](README.md) first for the shared rules, file map and testing quirks. This is step 11 of `docs/plans/05a-quotes-plan.md`. Steps 7–10 must already be committed.

## Goal

Bring the docs in line with what was built, run every check, and **stop and ask the user before the TJ validation**.

## Docs to update

### `docs/architecture/overview.md`

- **Layers table.** The domain row: `shared/quotes/` (types, measures, phone, pricing, snapshot, validation, whatsapp, parse). The data-access row:
  - `QuoteRepository` and `DraftStore`;
  - the plugin, now `app/plugins/storage.client.ts`;
  - composables `useQuotes`, `useDraft`, `useStorageStatus`.
- **Quote interface table**, like the catalog one: operations `load`, `saveQuote(input, target?)`, `onExternalChange`, and their results and failure reasons. Mark it as the **future API contract**.
  - `DraftStore` is local only, not part of the server API.
- **Storage keys table.** Add `orcaflex.quotes`, `orcaflex.quotes.backup`, `orcaflex.draft` and `orcaflex.draft.backup`, each with its format:
  - quotes: `{ version: 1, data: { quotes } }`;
  - draft: `{ version: 1, data: Draft }`, where the draft keeps the fields as typed.
- **Fix outdated text.** "Pricing and the name/phone filter come in step 5" and "The quotes key arrives in step 5" are now out of date.
- **Personal data:** customer name, phone and email are stored unencrypted in this browser, in both the draft and the saved quotes. Use fictitious data only in phase 1.
- **Known limitations:**
  - **"Decide in step 5"** (a stored version newer than the app knows). 5a introduced only version-1 keys, so nothing changed yet. Either update the note to say the decision now applies to the catalog, quotes and draft keys, or decide it with the user. **Ask the user** rather than deciding alone, and don't silently drop the note.
  - Saving from several tabs: the number comes from the latest data. The draft is shared and the last write wins.
  - If S2 (a `localStorage.clear()` from another tab is ignored) also affects quotes, list it.

### `docs/business/spec.md`

- Update the roadmap or status line: step 5a done, 5b pending.

### `docs/plans/05a-quotes-plan.md`

- Fill the **"Deviations found during implementation"** table at the end, in the same format as `docs/plans/04-catalog-plan.md`. Known deviations:

| Planned | Done | Why |
|---|---|---|
| `DraftStore.save` → `ok \| saveFailed \| savingDisabled` | Also `reset`, and `clear()` returns the same result type | The stored draft is backed up before an unreadable value is replaced; the page shows the draft warning. |
| Repository test "nothing written on invalid input" | Checks that no quote was added | Reading empty storage writes the empty list on first use. |
| One status per screen | Storage status per data set (`useStorageStatus`), with banner wording per data set | Each key has its own backup and status. |
| `test/unit/quotes/fixtures.ts` and `test/nuxt/quotes/fixtures.ts` | Shared fixtures added | Tests reuse the layout example lines. |

  Add whatever steps 7–10 recorded. Check the commits `git log feat/catalog-screen..feat/quote-screen` for anything else that differs from the plan.

### `README.md`

- Mention the Orçamentos screen if the README lists features.

## Final checks (run all, read the exit codes)

```bash
npm run lint
```
```bash
npm run typecheck
```
```bash
npm test
```
```bash
npm run build
```
```bash
npm run test:e2e
```

Report the counts that were actually seen. For comparison:

| Check | Last known count |
|---|---|
| `npm test` | 330 (step 6) |
| E2E | 87 (step 5) |

## Commit

- Commit, for example: "Document step 5a: quotes, draft storage and deviations".
- Don't push.

## Then STOP and ask the user

1. Report to the user:
   - the summary of 5a;
   - all checks with their results;
   - the contract and data-format changes: new `QuoteRepository`, new keys `orcaflex.quotes` and `orcaflex.draft`, version 1;
   - the personal-data and security impact: customer data in unencrypted `localStorage`, data sent to WhatsApp only when the user acts, no `v-html`, stored data validated at runtime;
   - the open items: S1–S4 from step 4, part 5b, the Node update.
2. Ask whether to run the final **TJ validation**:
   - in a **new** clean-context general-purpose agent;
   - with the TJ validation skill (`tj_skill_get`), all five lenses, no Red Team;
   - never a fork, never an earlier validator.
3. If the user says yes, relay its report **word for word**, unchanged.
4. Update the memory note `orcaflex-restart-tj.md` with the 5a status.
