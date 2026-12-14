# Step 9 — Storage feedback and multiple tabs (E2E)

Read [README.md](README.md) first for the shared rules, file map and testing quirks. This is step 9 of `docs/plans/05a-quotes-plan.md`. Steps 7 and 8 must already be committed, so quotes can be built and saved on screen.

## Goal

Prove in the browser that every 5a storage rule for the quotes and draft keys behaves as the spec says. Mostly new E2E tests. Fix the app wherever a test exposes a gap, and record any behaviour change as a plan deviation.

## Rules to prove (spec `docs/features/05-quotes.md`, ADR 0002)

**Keys and backups:**
- Saved quotes live in `orcaflex.quotes` (backup `orcaflex.quotes.backup`).
- The quote in progress lives in `orcaflex.draft` (backup `orcaflex.draft.backup`).
- Each value is `{ version: 1, data }`.

**When stored data can't be read** (bad JSON, failed checks, unknown or newer version):
- the raw text is copied to that key's backup;
- only that key is reset;
- a warning is shown for that data set.

**When the backup can't be written:**
- that key is left untouched;
- saving for that data set is disabled;
- a permanent banner is shown.

**Banner wording** is in `app/components/StorageBanner.vue`:
- Quotes: "Os orçamentos salvos neste navegador não puderam ser lidos." / "Não é possível salvar orçamentos neste navegador no momento."
- Draft: "O orçamento em andamento guardado neste navegador não pôde ser lido." / "Não é possível guardar o orçamento em andamento neste navegador no momento."

**When a draft write fails:** the page shows the non-blocking status "Não foi possível guardar a última alteração neste navegador." (`writeFailed` in `useDraft`), and the screen keeps working.

**Several tabs:**
- Quote numbers come from the **latest stored data**: highest stored number + 1.
- There is one shared draft and the last write wins, but **a tab's screen is never replaced** by another tab's edits.
- A tab restores the stored draft when it opens.

## E2E tests to add (`test/e2e/quote-storage.spec.ts` or `quotes.spec.ts`)

Use the patterns in `test/e2e/storage.spec.ts`:
- Seed with `page.addInitScript` and a `sessionStorage` "seeded" flag.
- Make `Storage.prototype.setItem` throw `QuotaExceededError` for one key.

Tests:

1. **Corrupted quotes key.**
   - Seed `orcaflex.quotes` with `{broken`.
   - Expect: the quotes warning is shown; the backup equals `{broken`; the catalog still has 9 items in Cadastros, and the catalog key is untouched; saving a new quote then works and gets number 1.
2. **Quotes backup can't be written.**
   - Seed broken quotes and make `orcaflex.quotes.backup` throw.
   - Expect: the permanent banner; Salvar orçamento and Salvar e enviar are disabled; `orcaflex.quotes` still holds `{broken`.
3. **Corrupted draft.**
   - Expect: the draft warning; the backup is kept; the simulation starts empty; the quotes and catalog keys are untouched.
4. **Draft write failing.**
   - Make `setItem('orcaflex.draft', …)` throw after load.
   - Expect: typing a name shows the non-blocking warning; the quote can still be saved.
5. **Numbering across tabs.**
   - Two pages in the same context (tabs A and B).
   - A saves and gets "Orçamento 1 salvo.". B, opened before A saved, then saves and gets "Orçamento 2 salvo.".
6. **Draft not replaced across tabs.**
   - A and B both open. A types the name "Maria Souza"; B's name field stays as it was.
   - Reload B: B now shows A's draft, because the last write wins and a tab restores on open.

Customer data must be fictitious. Don't log storage contents.

## Known gaps worth checking while here

- `useQuotes` refreshes on `storage` events for its own key only. A `localStorage.clear()` from another tab (event `key === null`) is ignored. That is step-4 review finding S2, left open by the user's choice. **Don't fix it unless the user asks.** If a test hits it, note it instead.
- The README's "S1–S4 are out of scope" still applies.

## Checks and commit

- Run all five checks: lint, typecheck, `npm test`, build, E2E.
- Commit, for example: "Cover quote and draft storage rules and multiple tabs in E2E".

## Report to the user

- Which rules are now proven.
- Any app fix made, and any behaviour change, recorded as a plan deviation.
