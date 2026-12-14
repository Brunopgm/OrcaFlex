# Step 8 — Salvar orçamento, Salvar e enviar, Limpar

Read [README.md](README.md) first for the shared rules, file map and testing quirks. This is step 8 of `docs/plans/05a-quotes-plan.md`. Step 7 must already be committed, so lines can be added on screen.

## Goal

Save the quote being built, optionally send it on WhatsApp, and clear it.

## What to build (spec `docs/features/05-quotes.md`, part 5a)

**Buttons** go in the summary's default slot (`QuoteSummary.vue`), as in the layout:

| Button | Style |
|---|---|
| **Salvar orçamento** | primary |
| **Salvar e enviar** | outline |
| **Limpar** | neutral/ghost |

**Salvar orçamento:**
1. Run `quoteFromDraft(draft)` from `shared/quotes/validation.ts`.
2. **If it is invalid:**
   - set `showErrors` so the "required" messages appear on the `LineCard`s and the `CustomerCard` (pass `errors.customer` to the card);
   - show `errors.quote` (no lines, total over the limit) in the summary;
   - save nothing.
   - Consider moving focus or scrolling to the first error.
3. **If it is valid:** call `useQuotes().saveQuote(result.input)`.
   - **On success:**
     - show the toast **"Orçamento N salvo."**, where N comes from the saved quote;
     - clear the simulation and the stored draft with `useDraft().clear()`;
     - reset `showErrors`.
   - **On failure:**
     - show `failureMessage(result, 'quote')` in an alert;
     - keep everything on screen;
     - for an `invalid` result, show the field errors that came back.
4. While saving, the buttons show a loading state. A double click must not save twice.
5. If the quotes status is `savingDisabled`, both save buttons are disabled (the layout banner already explains why).

**Salvar e enviar:**
1. Save exactly as above.
2. On success, call `window.open(whatsappLink(quote), '_blank', 'noopener')`.
   - **If `window.open` returns `null`** (popup blocked), show an alert with a link **"Abrir WhatsApp"**: `<a href=… target="_blank" rel="noopener noreferrer">`. Keep it until the user dismisses it.
   - Keep the saved quote in a ref, because the draft has already been cleared by then.
3. The WhatsApp text and link come from `whatsappText` and `whatsappLink`. Never build them in the component.
4. Never use `v-html`.

**Limpar:**
- With data on screen, it opens **`ConfirmClear.vue`**: a `UModal` asking to confirm, with clear wording, e.g. "Limpar a simulação?", Limpar / Cancelar.
  - "Data on screen" means any customer field not blank, or at least one line.
- On confirm, call `useDraft().clear()`.
- Without data, it clears at once (or does nothing).
- Follow the `ConfirmDelete` / `DeleteConfirmation` split: the dialog wraps a plain, testable component.

**Popup risk:** Chromium keeps the user activation for a few seconds, so `window.open` after a local async save normally works. The fallback link covers browsers that block it.

## Tests (write first)

**Component tests:**
- The summary buttons emit their events and are disabled while saving or when saving is disabled.
- `ConfirmClear` behaves as described.
- If the save flow lives in a composable or a testable component: an invalid draft shows messages and calls nothing; a valid one calls `saveQuote` with the right input.

**E2E** (`test/e2e/quotes.spec.ts`; fictitious customer Maria Souza, `11900000001`):
1. A valid quote saves with the toast "Orçamento 1 salvo." and the screen is cleared. A second save gives "Orçamento 2 salvo.".
2. Saving an empty or invalid quote shows the messages, and nothing is stored: `orcaflex.quotes` stays empty.
3. Salvar e enviar opens a popup whose URL starts with `https://wa.me/5511900000001?text=`.
   - Catch it with Playwright: `const popup = page.waitForEvent('popup')`.
   - Check the URL only. **Don't let it load wa.me**: block the request with `context.route('https://wa.me/**', r => r.abort())`, or read the URL before it navigates.
4. Popup blocked: stub `window.open` to return `null` with an init script. The "Abrir WhatsApp" link appears with the same href.
5. Limpar with data asks for confirmation; Cancelar keeps the data; Limpar clears it and the stored draft.
6. A failed save (make `setItem` throw for `orcaflex.quotes`) shows the error and keeps the screen.

## Checks and commit

- Run all five checks: lint, typecheck, `npm test`, build, E2E.
- Commit, for example: "Save quotes, send by WhatsApp and clear the simulation".

## Report to the user

- **Privacy:** "Salvar e enviar" sends the customer's name and the quote to WhatsApp, a third party, but only when the user acts. Mention it in the report.
- No interface or stored-format change is expected; report any that happen.
