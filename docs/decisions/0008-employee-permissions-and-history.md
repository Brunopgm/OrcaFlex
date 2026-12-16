# 0008 — Employee permissions and record history

- Status: accepted (2026-12-16)
- Date: 2026-12-16
- Amends: `0007-stores-and-roles.md` (role `employee`: "everything but team")
- Spec: `docs/features/08-permissions-and-history.md`

## Context

Step 7 gave employees the same store powers as admins except Equipe. Stores want employees to sell without changing prices or other people's quotes, and want an audit trail of who changed what.

## Decision

- **Employee = read everything, create quotes, edit own quotes.** Catalog writes use the store-admin guard; a quote edit by an employee is allowed only when `createdBy.email` matches the signed-in email. The check runs inside the save transaction on the stored quote, before the revision check, so the body can never claim a creator and a refusal never depends on the caller's revision.
- **Quote creator stored on the quote** (`createdBy: { email, name? }`), set by the server at creation. Legacy quotes without it are admin-only.
- **History as an append-only collection per store** (`stores/{storeId}/history`), one entry per write, written in the same transaction as the write. The diff is computed on the server from the stored "before" and the saved "after", never sent by the browser.
- **History never copies customer data**: only "customer name/phone/email changed".
- **Read by record** (`GET /api/history?entity=&id=`), filtered by `entityId` with a single-field index; entity checked in memory.
- The actor's email is stored for audit but not returned by the history route; screens show the name and role.

## Consequences

- Every catalog and quote store function takes the actor (email, name, role) besides the store ID.
- One more document write per save; history grows without bound (fine at this scale; retention is a later decision).
- Coworkers' names (and the quote creator's email) become visible to every store member.
- Deleted items and models keep history but have no screen yet.
