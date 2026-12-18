# 0009 — Quote PDF in the browser and store files in Cloud Storage

- Status: accepted (2026-12-17)
- Date: 2026-12-17
- Spec: `docs/features/10-store-profile-and-quote-pdf.md`

## Context

Stores want to send quotes as a PDF with their own identity (logo, contacts, validity, notes).
OrcaFlex serves any kind of store. The WhatsApp `wa.me` link only carries text, and quotes hold
customer personal data.

## Decision

- **PDF made in the browser** with `pdfmake`, loaded only when a PDF is asked for. Phones and
  tablets share the file with the Web Share API (WhatsApp, e-mail, any app); elsewhere it is
  downloaded. No server PDF route and no public link to a quote: customer data stays on the device.
  pdfmake gets plain text nodes only and a URL policy that blocks every network fetch.
- **Store profile** in `stores/{storeId}/settings/profile`: written by store admins through
  `PUT /api/store/profile` (revision checked), read by every member (`GET`, needed for PDFs).
- **Validity and notes frozen on the quote** (`validUntil`, `notes`) by the server on the first
  save, so a sent PDF never changes later. Header data (logo, name, contacts) always comes from the
  current profile.
- **Logo in Cloud Storage (Firebase Storage)**, one object per store (`stores/{storeId}/logo`),
  behind a `LogoStorage` interface. Uploads go through the API (`PUT/GET/DELETE /api/store/logo`)
  with the same server credentials as Firestore; the bucket's rules deny every browser. PNG or JPEG
  only (no SVG: it can carry scripts), resized in the browser to 400 px, at most 150 KB, checked
  again on the server by size and magic bytes. Until `NUXT_FIREBASE_STORAGE_BUCKET` is set, uploads
  answer `503 logoUnavailable` and the rest of the profile works.

## Alternatives

- Server-made PDF with an expiring link in the WhatsApp text: one message for the customer, but a
  link exposes personal data to anyone holding it; needs tokens and expiry.
- Logo as a data URL inside the Firestore profile: no new service, but makes every profile read
  heavier and mixes binary data into documents. Kept out in favour of Storage, as the team decided.
- WhatsApp Business API: attaches files directly, but paid, needs Meta approval.

## Consequences

- Bundle: pdfmake and its fonts (~1 MB) live in a lazy chunk.
- Setting up logos needs: the bucket (Firebase Storage) in each project, `NUXT_FIREBASE_STORAGE_BUCKET`
  on Vercel, `firebase deploy --only storage` for the rules, and the service account allowed to
  write objects (Storage Object Admin on the bucket).
- The PDF shows the business data a store chose to publish; the store's CPF is personal data of its
  owner, shown only because the admin typed it for this purpose. Nothing from the profile is logged.
