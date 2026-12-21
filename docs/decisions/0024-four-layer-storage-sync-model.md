# 0024 Four-layer storage and sync model

2026-12-21 · Tope · Card: `#86` (RO-100); review `ops-hub/records/2026-12-21-readover-sync-storage-review.md`
Replaces: none · Replaced by: none

## Context
The sync and storage cards were written for a provider-only world. A Cloudflare Workers static host now serves staging
(`readover-staging.topearebi.workers.dev`), so an optional server layer can be built. Record 0023 removed the blanket
ban on services; the core app still needs no account (0023, 0021).

## Decision
Readover's storage and sync is organised as four layers, and every new sync or storage card names the layer it
belongs to:

1. **Local storage (the base).** IndexedDB on the device; the app works fully offline with no server and no account.
   Nothing may risk local writing; local-only data is visible and exportable.
2. **BYOS (bring your own storage).** The user's own GitHub, Dropbox, WebDAV, S3/R2 or folder, reached directly from
   the browser behind one provider interface. No provider may silently lose or overwrite text.
3. **Zero-knowledge sync (optional).** A hosted data home the Worker can store but cannot read: only ciphertext keyed
   by a device key (the Reflex D1 pattern, `SHA-256(key)` + an opaque payload). No note text, tokens or keys
   server-side. Merging stays client-side. It removes the GitHub dependency for settings, favourites and progress,
   and never replaces the local base.
4. **Transfers.** Moving or copying writing between the layers and sources without loss: device to BYOS,
   source to source, library export and import, books and their highlights, and an origin move.

## Consequences
- BYOS cards (`RO-61`, `RO-128`, `RO-80`/`81`/`84`, the provider bugs) and local cards (`RO-60`, `RO-44`,
  `RO-73`/`74`, `RO-101`/`102`/`117`) stand as they are.
- Zero-knowledge sync is carried by `RO-100` (promoted from Icebox), with `RO-19` as its client engine and `RO-18`
  merging client-side; new cards are needed for the server contract, device enrolment, key management and a
  "server never sees plaintext" test.
- The GitHub sign-in relay (`RO-99`) targets the Worker's own origin.
- The Worker static host is the home of this layer; its integration is `RO-148`/`149`/`150`.
